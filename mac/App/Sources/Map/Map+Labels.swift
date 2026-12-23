import PDDApi

extension Level {
  var label: String {
    switch self {
    case .line: "제품군"
    case .product: "제품"
    case .feature: "기능"
    }
  }
}

extension CardSort {
  var label: String {
    switch self {
    case .line: "제품군"
    case .product: "제품"
    case .feature: "기능"
    case .entry: "시작하는 곳"
    case .screen: "화면"
    case .overlay: "위에 뜨는 화면"
    case .element: "요소"
    case .process: "처리"
    case .store: "저장소"
    case .external: "바깥"
    }
  }
}

extension FlagState {
  var label: String {
    switch self {
    case .on: "켜짐"
    case .off: "꺼짐"
    case .partial: "일부만 켜짐"
    case .missing: "원격에 없음"
    case .unknown: "모름"
    }
  }
}

extension RuleState {
  var label: String {
    switch self {
    case .fail: "실패"
    case .unknown: "결과 없음"
    case .none: "테스트 없음"
    case .pass: "통과"
    case .screen: "화면으로 확인"
    }
  }
}
