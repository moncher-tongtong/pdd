import SwiftSyntax

/// 멤버 본문 하나를 훑어 ``Facts/Member``를 채워요.
final class MemberScanner: SyntaxVisitor {
  /// 버튼 없이 사용자가 시키는 일이에요.
  private static let gestures = [
    "onDelete": "지우면",
    "onMove": "끌어 옮기면",
    "onSubmit": "입력을 마치면",
    "refreshable": "당겨서 새로 고치면",
  ]
  /// 뷰를 따로 띄우는 수정자와 그 뷰가 되는 노드의 종류예요.
  private static let openers = [
    "fullScreenCover": "overlay",
    "navigationDestination": "screen",
    "popover": "overlay",
    "sheet": "overlay",
  ]

  /// 뷰 하나를 통째로 감싸는 것이에요.
  private static let wrappers: Set<String> = ["Group", "NavigationStack", "ScrollView", "map"]

  private(set) var member: Facts.Member
  private let bound: Set<String>

  /// - Parameter bound: 멤버의 인자나 지역 변수가 가린 이름이에요. 프로퍼티로 읽지 않아요.
  init(name: String, bound: Set<String>) {
    member = Facts.Member(name: name)
    self.bound = bound
    super.init(viewMode: .sourceAccurate)
  }

  override func visit(_ node: MemberAccessExprSyntax) -> SyntaxVisitorContinueKind {
    if let chain = ExprSyntax(node).chain {
      member.uses.append(chain)
      addReference(node, to: chain)
    }
    // `sheet(item: $photo, content: PhotoView.init)`처럼 이름만 넘긴 뷰예요.
    if
      node.declName.baseName.text == "init",
      node.parent?.as(FunctionCallExprSyntax.self)?.calledExpression.id != node.id,
      let name = node.base?.typeName
    {
      member.views.append(Facts.ViewUse(
        type: name,
        label: nil,
        actions: [],
        reads: [],
        gates: gates(node),
        spot: spot(node),
      ))
    }
    return .visitChildren
  }

  override func visit(_ node: DeclReferenceExprSyntax) -> SyntaxVisitorContinueKind {
    if node.parent?.as(MemberAccessExprSyntax.self)?.declName.id != node.id {
      addReference(node, to: [node.baseName.text])
    }
    return .visitChildren
  }

  override func visit(_ node: FunctionCallExprSyntax) -> SyntaxVisitorContinueKind {
    if let reference = node.calledExpression.as(DeclReferenceExprSyntax.self) {
      let name = reference.baseName.text
      member.uses.append([name])
      if name == "Binding", let set = node.closure("set") {
        let get = node.closure("get") ?? node.trailingClosure
        addChange(node, of: get?.statements.trimmedDescription, uses: set.chains)
      }
    }
    if let name = node.calledExpression.typeName {
      member.views.append(viewUse(node, type: name))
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
        member.lifecycle.append(Facts.Lifecycle(when: when, uses: uses, gates: gates(node)))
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

  private func addReference(_ node: some SyntaxProtocol, to chain: [String]) {
    member.references.append(
      Facts.Reference(chain: chain, gates: gates(node), spot: spot(node))
    )
  }

  private func addChange(_ call: FunctionCallExprSyntax, of subject: String?, uses: [[String]]) {
    let when = "\(subject ?? "") 값이 바뀌면"
    member.lifecycle.append(Facts.Lifecycle(when: when, uses: uses, gates: gates(call)))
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
      gates: gates(call),
      spot: spot(call),
    )
  }

  private func gates(_ node: some SyntaxProtocol) -> [[String]] {
    unbound(node.gates)
  }

  func unbound(_ chains: [[String]]) -> [[String]] {
    chains.filter { !bound.contains($0[0]) }
  }

  private func spot(_ node: some SyntaxProtocol) -> Facts.Spot {
    for inner in sequence(first: Syntax(node), next: \.parent) {
      if let items = inner.as(CodeBlockItemListSyntax.self), items.count(where: \.isValue) > 1 {
        return .piece
      }
      guard
        let outer = inner.parent?.as(FunctionCallExprSyntax.self),
        // 수정자가 붙은 뷰는 띄우는 뷰가 아니라 띄우는 자리예요.
        inner.id != Syntax(outer.calledExpression).id
      else { continue }
      if let kind = outer.modifier.flatMap({ Self.openers[$0] }) {
        return .opened(kind)
      }
      if outer.isLink(to: node) {
        return .opened("screen")
      }
      if !Self.wrappers.contains(outer.calledExpression.typeName ?? outer.modifier ?? "") {
        return .piece
      }
    }
    return .whole
  }
}

extension CodeBlockItemSyntax {
  fileprivate var isValue: Bool {
    !item.is(DeclSyntax.self)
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

  /// 이것이 `NavigationLink`이고 `node`가 눌러 들어가는 쪽에 있는지예요. 나머지는 링크의 라벨이에요.
  fileprivate func isLink(to node: some SyntaxProtocol) -> Bool {
    guard calledExpression.trimmedDescription == "NavigationLink" else { return false }
    let destination = arguments.first { $0.label?.text == "destination" }.map(Syntax.init)
    let isValue = arguments.contains { $0.label?.text == "value" }
    let opened = destination ?? (isValue ? nil : trailingClosure.map(Syntax.init))
    return sequence(first: Syntax(node), next: \.parent).contains { $0.id == opened?.id }
  }

  /// 인자나 이름 붙은 후행 클로저로 준 클로저예요.
  fileprivate func closure(_ label: String) -> ClosureExprSyntax? {
    arguments.first { $0.label?.text == label }?.expression.as(ClosureExprSyntax.self)
      ?? additionalTrailingClosures.first { $0.label.text == label }?.closure
  }
}

extension SyntaxProtocol {
  /// 이 자리를 보려면 참이어야 하는 이름 사슬이에요. `else`에 있으면 그 `if`는 빼요.
  fileprivate var gates: [[String]] {
    sequence(first: Syntax(self), next: \.parent)
      .flatMap { inner -> [[String]] in
        guard
          let branch = inner.parent?.as(IfExprSyntax.self),
          inner.id == Syntax(branch.body).id
        else { return [] }
        return branch.conditions.flatMap(\.requirements)
      }
  }
}

extension ExprSyntax {
  /// `Card`, `Card<Text>`, `HomeView.Card`, `Card.init`처럼 값을 만드는 타입의 이름이에요.
  fileprivate var typeName: String? {
    if let access = self.as(MemberAccessExprSyntax.self), access.declName.baseName.text == "init" {
      return access.base?.typeName
    }
    let name = self.as(DeclReferenceExprSyntax.self) ?? self.as(MemberAccessExprSyntax.self)?
      .declName
    if let text = name?.baseName.text {
      return text.first?.isUppercase == true ? text : nil
    }
    return self.as(GenericSpecializationExprSyntax.self)?.expression.typeName
  }

  /// `isNew ? "만들기" : "저장"`처럼 갈라지면 `만들기/저장`이에요.
  var stringLiteral: String? {
    if let elements = self.as(SequenceExprSyntax.self)?.elements {
      let choices = elements.compactMap { $0.as(UnresolvedTernaryExprSyntax.self)?.thenExpression }
      guard
        elements.dropLast().last?.is(UnresolvedTernaryExprSyntax.self) == true,
        let last = elements.last
      else { return nil }
      let texts = (choices + [last]).compactMap(\.stringLiteral).filter { !$0.isEmpty }
      return texts.count > choices.count ? texts.joined(separator: "/") : nil
    }
    return self.as(StringLiteralExprSyntax.self)?.segments
      .compactMap { $0.as(StringSegmentSyntax.self)?.content.text }
      .joined()
  }
}
