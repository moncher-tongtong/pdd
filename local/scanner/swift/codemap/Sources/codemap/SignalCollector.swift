import SwiftSyntax

/// 파일 하나에서 `Flag`와 `Event` enum의 case, 그리고 `Flag.이름`과 `Event.이름`을 쓴 줄을 모아요.
final class SignalCollector: SyntaxVisitor {
  private(set) var cases: [String: [Structure.Signal]] = [:]
  private(set) var uses: [String: [(name: String, place: Structure.Place)]] = [:]
  private let path: String
  private let converter: SourceLocationConverter

  init(path: String, tree: SourceFileSyntax) {
    self.path = path
    converter = SourceLocationConverter(fileName: path, tree: tree)
    super.init(viewMode: .sourceAccurate)
  }

  override func visit(_ node: EnumDeclSyntax) -> SyntaxVisitorContinueKind {
    let type = node.name.text
    guard Structure.signalTypes.contains(type) else { return .visitChildren }
    for item in node.memberBlock.members {
      for element in item.decl.as(EnumCaseDeclSyntax.self)?.elements ?? [] {
        let name = element.name.text
        let key = element.rawValue?.value.stringLiteral ?? name
        cases[type, default: []].append(Structure.Signal(name: name, key: key))
      }
    }
    return .visitChildren
  }

  override func visit(_ node: MemberAccessExprSyntax) -> SyntaxVisitorContinueKind {
    if
      let type = node.base?.as(DeclReferenceExprSyntax.self)?.baseName.text,
      Structure.signalTypes.contains(type)
    {
      let line = node.startLocation(converter: converter).line
      uses[type, default: []].append((
        node.declName.baseName.text,
        Structure.Place(file: path, line: line),
      ))
    }
    return .visitChildren
  }
}
