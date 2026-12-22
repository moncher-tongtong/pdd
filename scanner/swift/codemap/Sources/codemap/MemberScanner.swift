import SwiftSyntax

/// 멤버 본문 하나를 훑어 ``Facts/Member``를 채워요.
final class MemberScanner: SyntaxVisitor {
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
    if let reference = node.calledExpression.as(DeclReferenceExprSyntax.self) {
      let name = reference.baseName.text
      member.uses.append([name])
      if name.first?.isUppercase == true {
        member.views.append(viewUse(node, type: name))
      }
    }
    if
      let access = node.calledExpression.as(MemberAccessExprSyntax.self),
      access.declName.baseName.text == "onChange"
    {
      let subject = node.arguments.first { $0.label?.text == "of" }
      member.lifecycle.append(Facts.Lifecycle(
        modifier: "onChange",
        subject: subject?.expression.trimmedDescription,
        uses: node.trailingClosure?.chains ?? [],
      ))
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
    for ancestor in sequence(first: Syntax(call), next: \.parent) {
      if let branch = ancestor.as(IfExprSyntax.self) {
        reads += branch.conditions.chains
      }
    }
    let action = call.arguments.first { $0.label?.text == "action" }
    let actions = action.map(\.expression.chains) ?? call.trailingClosure?.chains ?? []
    return Facts.ViewUse(type: type, label: label, actions: actions, reads: reads)
  }
}

extension ExprSyntax {
  var stringLiteral: String? {
    self.as(StringLiteralExprSyntax.self)?.segments
      .compactMap { $0.as(StringSegmentSyntax.self)?.content.text }
      .joined()
  }
}
