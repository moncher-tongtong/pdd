import SwiftSyntax

extension ExprSyntax {
  /// 이름이 점으로 이어진 식을 이름 사슬로 풀어요. 호출, 옵셔널 체이닝, 서브스크립트는 건너뛰고 이름만 남겨요.
  var chain: [String]? {
    if let reference = self.as(DeclReferenceExprSyntax.self) {
      return [reference.baseName.text]
    }
    if let access = self.as(MemberAccessExprSyntax.self) {
      return access.base?.chain.map { $0 + [access.declName.baseName.text] }
    }
    if let call = self.as(FunctionCallExprSyntax.self) {
      return call.calledExpression.chain
    }
    if let optional = self.as(OptionalChainingExprSyntax.self) {
      return optional.expression.chain
    }
    if let unwrap = self.as(ForceUnwrapExprSyntax.self) {
      return unwrap.expression.chain
    }
    if let subscriptCall = self.as(SubscriptCallExprSyntax.self) {
      return subscriptCall.calledExpression.chain
    }
    return nil
  }
}

extension SyntaxProtocol {
  /// 이 노드 안에서 쓴 이름 사슬을 모두 모아요.
  var chains: [[String]] {
    let collector = ChainCollector(viewMode: .sourceAccurate)
    collector.walk(self)
    return collector.chains
  }
}

private final class ChainCollector: SyntaxVisitor {
  var chains: [[String]] = []

  override func visit(_ node: MemberAccessExprSyntax) -> SyntaxVisitorContinueKind {
    if let chain = ExprSyntax(node).chain {
      chains.append(chain)
    }
    return .visitChildren
  }

  override func visit(_ node: FunctionCallExprSyntax) -> SyntaxVisitorContinueKind {
    if let reference = node.calledExpression.as(DeclReferenceExprSyntax.self) {
      chains.append([reference.baseName.text])
    }
    return .visitChildren
  }
}
