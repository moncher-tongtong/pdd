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
    case .entry: "시작 지점"
    case .screen: "화면"
    case .overlay: "팝업"
    case .element: "화면 요소"
    case .process: "내부 처리"
    case .store: "데이터 저장소"
    case .external: "외부 서비스"
    }
  }
}

extension FlagState {
  var label: String {
    switch self {
    case .on: "켜짐"
    case .off: "꺼짐"
    case .partial: "일부만 켜짐"
    case .missing: "플래그 서비스에 없음"
    case .unknown: "알 수 없음"
    }
  }
}

extension RuleState {
  var label: String {
    switch self {
    case .fail: "테스트 실패"
    case .unknown: "테스트 결과 없음"
    case .none: "테스트 없음"
    case .pass: "테스트 통과"
    case .screen: "사람이 화면에서 확인"
    }
  }
}
