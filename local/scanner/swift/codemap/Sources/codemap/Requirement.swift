import SwiftSyntax

extension ConditionElementSyntax {
  /// 이 조건이 맞으면 함께 참인 이름 사슬이에요.
  var requirements: [[String]] {
    switch condition {
    case .expression(let expression):
      expression.requirements
    case .optionalBinding(let binding):
      binding.initializer?.value.requirements ?? []
    default:
      []
    }
  }
}

extension ExprSyntax {
  /// 이 식이 참이면 함께 참인 이름 사슬이에요. `&&`로 이은 것은 하나씩 봐요. `isOn(Flag.이름)`과 이름 사슬만 세요. `!`나 `||`,
  /// `이름.isEmpty`처럼 이름이 거짓이어도 참일 수 있는 식은 이름 사슬로 풀리지 않거나 플래그까지 이어지지 않아요.
  var requirements: [[String]] {
    guard let elements = self.as(SequenceExprSyntax.self)?.elements else {
      return [chain, checkedFlag].compactMap(\.self)
    }
    let isSplit = elements.contains { $0.is(UnresolvedTernaryExprSyntax.self) || $0.joins("||") }
    return isSplit
      ? []
      : elements.split { $0.joins("&&") }
        .flatMap { $0.count == 1 ? $0.flatMap(\.requirements) : [] }
  }

  private var checkedFlag: [String]? {
    guard let call = self.as(FunctionCallExprSyntax.self), chain?.last == "isOn" else { return nil }
    return call.arguments.first?.expression.chain
  }

  private func joins(_ name: String) -> Bool {
    self.as(BinaryOperatorExprSyntax.self)?.operator.text == name
  }
}

extension CodeBlockItemListSyntax {
  /// 본문이 돌려주는 값이 참이면 함께 참인 이름 사슬이에요. `guard`로 거짓을 돌려주는 줄 다음에 값을 돌려주는 본문만 봐요.
  var requirements: [[String]] {
    let guards = dropLast().map { $0.item.as(GuardStmtSyntax.self) }
    let isPlain = guards.allSatisfy {
      ["return false", "return nil"].contains($0?.body.statements.trimmedDescription)
    }
    guard isPlain, let last = last?.item else { return [] }
    let value = last.as(ReturnStmtSyntax.self)?.expression ?? last.as(ExprSyntax.self)
    return guards.compactMap(\.self).flatMap(\.conditions).flatMap(\.requirements)
      + (value?.requirements ?? [])
  }
}
