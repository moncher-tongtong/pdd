import SwiftSyntax

/// 파일마다 타입과 확장을 찾아 ``Facts/TypeFacts``로 모아요. 이름이 같으면 하나로 합쳐요.
final class TypeCollector: SyntaxVisitor {
  private(set) var types: [String: Facts.TypeFacts] = [:]
  private(set) var order: [String] = []
  private var testFunctions: [(type: String, name: String, isMarked: Bool)] = []

  /// `@Test`가 붙은 함수와 XCTest의 `test`로 시작하는 메서드예요. `타입/이름`으로 적고 이름에서 백틱은 떼요.
  var tests: [String] {
    testFunctions.filter { $0.isMarked || types[$0.type]?.kind == "class" }
      .map { "\($0.type)/\($0.name)" }
  }

  init() {
    super.init(viewMode: .sourceAccurate)
  }

  override func visit(_ node: StructDeclSyntax) -> SyntaxVisitorContinueKind {
    collect(node.name.text, "struct", node.inheritanceClause, node.attributes, node.memberBlock)
  }

  override func visit(_ node: ClassDeclSyntax) -> SyntaxVisitorContinueKind {
    collect(node.name.text, "class", node.inheritanceClause, node.attributes, node.memberBlock)
  }

  override func visit(_ node: ActorDeclSyntax) -> SyntaxVisitorContinueKind {
    collect(node.name.text, "actor", node.inheritanceClause, node.attributes, node.memberBlock)
  }

  override func visit(_ node: EnumDeclSyntax) -> SyntaxVisitorContinueKind {
    collect(node.name.text, "enum", node.inheritanceClause, node.attributes, node.memberBlock)
  }

  override func visit(_ node: ExtensionDeclSyntax) -> SyntaxVisitorContinueKind {
    collect(
      node.extendedType.trimmedDescription,
      "extension",
      node.inheritanceClause,
      node.attributes,
      node.memberBlock,
    )
  }

  private func collect(
    _ name: String,
    _ kind: String,
    _ inheritance: InheritanceClauseSyntax?,
    _ attributes: AttributeListSyntax,
    _ block: MemberBlockSyntax,
  ) -> SyntaxVisitorContinueKind {
    let inherits = inheritance?.inheritedTypes.map(\.type.trimmedDescription) ?? []
    let attributeNames = attributes.compactMap {
      $0.as(AttributeSyntax.self)?.attributeName.trimmedDescription
    }
    if types[name] == nil {
      order.append(name)
      types[name] = Facts.TypeFacts(name: name, kind: kind, inherits: [], attributes: [])
    }
    if kind != "extension" {
      types[name]?.kind = kind
    }
    types[name]?.inherits += inherits
    types[name]?.attributes += attributeNames
    for item in block.members {
      add(item.decl, to: name)
    }
    return .visitChildren
  }

  private func add(_ decl: DeclSyntax, to name: String) {
    if let function = decl.as(FunctionDeclSyntax.self), let body = function.body {
      let isMarked = function.attributes.contains {
        $0.as(AttributeSyntax.self)?.attributeName.trimmedDescription == "Test"
      }
      let hasTestName = function.name.text.hasPrefix("test")
        && function.signature.parameterClause.parameters.isEmpty
      if isMarked || hasTestName {
        testFunctions.append((name, function.name.text.filter { $0 != "`" }, isMarked))
      }
      types[name]?.members.append(
        scan(function.name.text, body, in: function, returning: body.statements)
      )
    } else if let initializer = decl.as(InitializerDeclSyntax.self), let body = initializer.body {
      types[name]?.members.append(scan("init", body, in: initializer))
    } else if let variable = decl.as(VariableDeclSyntax.self) {
      for binding in variable.bindings {
        guard let property = binding.pattern.as(IdentifierPatternSyntax.self)?.identifier.text
        else { continue }
        let type = binding.typeAnnotation?.type.trimmedDescription
          ?? binding.initializer?.value.as(FunctionCallExprSyntax.self)?.calledExpression
          .as(DeclReferenceExprSyntax.self)?.baseName.text
        types[name]?.properties.append(Facts.Property(name: property, type: type))
        if let accessors = binding.accessorBlock {
          types[name]?.members.append(
            scan(property, accessors, in: accessors, returning: accessors.getter)
          )
        }
      }
    } else if let choice = decl.as(IfConfigDeclSyntax.self) {
      for item in choice.clauses.compactMap({ $0.elements?.as(MemberBlockItemListSyntax.self) })
        .joined()
      {
        add(item.decl, to: name)
      }
    }
  }

  private func scan(
    _ name: String,
    _ body: some SyntaxProtocol,
    in decl: some SyntaxProtocol,
    returning statements: CodeBlockItemListSyntax? = nil,
  ) -> Facts.Member {
    let scanner = MemberScanner(name: name, bound: decl.boundNames)
    scanner.walk(body)
    var member = scanner.member
    member.requirements = scanner.unbound(statements?.requirements ?? [])
    return member
  }
}

extension AccessorBlockSyntax {
  fileprivate var getter: CodeBlockItemListSyntax? {
    switch accessors {
    case .getter(let statements):
      statements
    case .accessors(let accessors):
      accessors.first { $0.accessorSpecifier.tokenKind == .keyword(.get) }?.body?.statements
    }
  }
}
