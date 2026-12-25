import SwiftSyntax

extension SyntaxProtocol {
  /// 이 안에서 인자나 지역 변수로 새로 지은 이름이에요. 같은 이름의 프로퍼티를 가려요. `@Bindable var model = model`처럼 그
  /// 프로퍼티를 담은 이름은 빼요.
  var boundNames: Set<String> {
    let collector = BoundNameCollector(viewMode: .sourceAccurate)
    collector.walk(self)
    return collector.names
  }
}

private final class BoundNameCollector: SyntaxVisitor {
  var names: Set<String> = []

  override func visit(_ node: FunctionParameterSyntax) -> SyntaxVisitorContinueKind {
    names.insert((node.secondName ?? node.firstName).text)
    return .visitChildren
  }

  override func visit(_ node: ClosureParameterSyntax) -> SyntaxVisitorContinueKind {
    names.insert((node.secondName ?? node.firstName).text)
    return .visitChildren
  }

  override func visit(_ node: ClosureShorthandParameterSyntax) -> SyntaxVisitorContinueKind {
    names.insert(node.name.text)
    return .visitChildren
  }

  override func visit(_ node: IdentifierPatternSyntax) -> SyntaxVisitorContinueKind {
    let name = node.identifier.text
    let value = node.parent?.as(PatternBindingSyntax.self)?.initializer
      ?? node.parent?.as(OptionalBindingConditionSyntax.self)?.initializer
    if ![[name], ["self", name]].contains(value?.value.chain) {
      names.insert(name)
    }
    return .visitChildren
  }
}
