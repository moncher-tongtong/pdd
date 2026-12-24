import SwiftSyntax

/// 멤버 본문 하나를 훑어 ``Facts/Member``를 채워요.
final class MemberScanner: SyntaxVisitor {
  /// 버튼 없이 사용자가 시키는 일이에요.
  private static let gestures = ["onDelete": "지우면", "onMove": "끌어 옮기면", "onSubmit": "입력을 마치면"]
  /// 뷰를 따로 띄우는 수정자와 그 뷰가 되는 노드의 종류예요.
  private static let openers = ["navigationDestination": "screen", "sheet": "overlay"]

  private(set) var member: Facts.Member

  init(name: String) {
    member = Facts.Member(name: name)
    super.init(viewMode: .sourceAccurate)
  }

  override func visit(_ node: MemberAccessExprSyntax) -> SyntaxVisitorContinueKind {
    if let chain = ExprSyntax(node).chain {
      member.uses.append(chain)
    }
    return .visitChildren
  }

  override func visit(_ node: FunctionCallExprSyntax) -> SyntaxVisitorContinueKind {
    if let chain = node.calledExpression.chain {
      member.calls.append(Facts.Call(chain: chain, gates: node.gates))
    }
    if let reference = node.calledExpression.as(DeclReferenceExprSyntax.self) {
      let name = reference.baseName.text
      member.uses.append([name])
      if name.first?.isUppercase == true {
        member.views.append(viewUse(node, type: name))
      }
      if name == "Binding", let set = node.closure("set") {
        let get = node.closure("get") ?? node.trailingClosure
        addChange(node, of: get?.statements.trimmedDescription, uses: set.chains)
      }
    }
    if let modifier = node.modifier {
      if modifier == "onChange" {
        let subject = node.arguments.first { $0.label?.text == "of" }
        addChange(
          node,
          of: subject?.expression.trimmedDescription,
          uses: node.trailingClosure?.chains ?? [],
        )
      } else if let when = Self.gestures[modifier] {
        let uses = node.trailingClosure?.chains ?? node.arguments.last?.expression.chains ?? []
        member.lifecycle.append(Facts.Lifecycle(when: when, uses: uses, gates: node.gates))
      }
    }
    return .visitChildren
  }

  /// `ApiAction`의 `run(reload: load)`처럼 부르지 않고 이름만 넘긴 메서드예요.
  override func visit(_ node: LabeledExprSyntax) -> SyntaxVisitorContinueKind {
    if node.label?.text == "reload", let method = node.expression.as(DeclReferenceExprSyntax.self) {
      member.uses.append([method.baseName.text])
    }
    return .visitChildren
  }

  override func visit(_ node: SequenceExprSyntax) -> SyntaxVisitorContinueKind {
    let elements = Array(node.elements)
    if
      elements.count >= 3,
      elements[1].is(AssignmentExprSyntax.self),
      let target = elements[0].chain
    {
      member.writes.append(target)
    }
    return .visitChildren
  }

  private func addChange(_ call: FunctionCallExprSyntax, of subject: String?, uses: [[String]]) {
    let when = "\(subject ?? "") 값이 바뀌면"
    member.lifecycle.append(Facts.Lifecycle(when: when, uses: uses, gates: call.gates))
  }

  private func viewUse(_ call: FunctionCallExprSyntax, type: String) -> Facts.ViewUse {
    var label = call.arguments.first { $0.label == nil }?.expression.stringLiteral
    var reads = [[String]]()
    var current = Syntax(call)
    while
      let access = current.parent?.as(MemberAccessExprSyntax.self),
      access.base.map(Syntax.init)?.id == current.id,
      let modifier = access.parent?.as(FunctionCallExprSyntax.self)
    {
      switch access.declName.baseName.text {
      case "accessibilityLabel":
        label = modifier.arguments.first?.expression.stringLiteral ?? label
      case "disabled":
        reads += modifier.arguments.chains
      default:
        break
      }
      current = Syntax(modifier)
    }
    let action = call.arguments.first { $0.label?.text == "action" }
    let actions = action.map(\.expression.chains) ?? call.trailingClosure?.chains ?? []
    return Facts.ViewUse(
      type: type,
      label: label,
      actions: actions,
      reads: reads + call.conditions.flatMap(\.chains),
      gates: call.gates,
      opensAs: opening(call),
    )
  }

  private func opening(_ call: FunctionCallExprSyntax) -> String? {
    for inner in sequence(first: Syntax(call), next: \.parent) {
      if
        let outer = inner.parent?.as(FunctionCallExprSyntax.self),
        // 수정자가 붙은 뷰는 띄우는 뷰가 아니라 띄우는 자리예요.
        inner.id != Syntax(outer.calledExpression).id,
        let kind = outer.modifier.flatMap({ Self.openers[$0] })
      {
        return kind
      }
    }
    return nil
  }
}

extension FunctionCallExprSyntax {
  /// `뷰.수정자(…)`처럼 부른 것의 이름이에요.
  fileprivate var modifier: String? {
    calledExpression.as(MemberAccessExprSyntax.self)?.declName.baseName.text
  }

  /// 이 자리를 둘러싼 `if`의 조건이에요.
  fileprivate var conditions: [ConditionElementSyntax] {
    sequence(first: Syntax(self), next: \.parent)
      .flatMap { $0.as(IfExprSyntax.self).map { Array($0.conditions) } ?? [] }
  }

  /// 이 자리를 보려면 참이어야 하는 조건 안의 이름 사슬이에요. `else`에 있거나 `!`나 `||`가 있는 조건은 거짓이어도 보일 수
  /// 있어서 빼요.
  fileprivate var gates: [[String]] {
    sequence(first: Syntax(self), next: \.parent)
      .flatMap { inner -> [ConditionElementSyntax] in
        guard
          let branch = inner.parent?.as(IfExprSyntax.self),
          inner.id == Syntax(branch.body).id
        else { return [] }
        return Array(branch.conditions)
      }
      .filter { condition in
        !condition.tokens(viewMode: .sourceAccurate).contains { ["!", "||"].contains($0.text) }
      }
      .flatMap(\.chains)
  }

  /// 인자나 이름 붙은 후행 클로저로 준 클로저예요.
  fileprivate func closure(_ label: String) -> ClosureExprSyntax? {
    arguments.first { $0.label?.text == label }?.expression.as(ClosureExprSyntax.self)
      ?? additionalTrailingClosures.first { $0.label.text == label }?.closure
  }
}

extension ExprSyntax {
  var stringLiteral: String? {
    self.as(StringLiteralExprSyntax.self)?.segments
      .compactMap { $0.as(StringSegmentSyntax.self)?.content.text }
      .joined()
  }
}
