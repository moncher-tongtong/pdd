/// Swift 코드에서 읽은 사실이에요. 화면, 요소, 처리로 묶는 일은 ``Deriver``가 해요.
struct Facts {
  /// 이름이 같은 타입과 확장은 하나로 합쳐요.
  let types: [TypeFacts]

  struct TypeFacts {
    let name: String
    /// `struct`, `class`, `actor`, `enum`, `extension` 가운데 하나예요. 확장만 있으면 `extension`이에요.
    var kind: String
    var inherits: [String]
    var attributes: [String]
    var properties: [Property] = []
    var members: [Member] = []
  }

  /// 저장하거나 계산하는 프로퍼티예요.
  struct Property {
    let name: String
    /// 적힌 타입이거나 `Foo()`로 만든 타입이에요. 둘 다 아니면 `nil`이에요.
    let type: String?
  }

  /// 함수, 이니셜라이저, 계산 프로퍼티의 본문에서 읽은 사실이에요.
  ///
  /// 이름 사슬은 `model.camera.start()`를 `["model", "camera", "start"]`로 푼 거예요.
  struct Member {
    let name: String
    var uses: [[String]] = []
    /// `=`의 왼쪽에 온 이름 사슬이에요.
    var writes: [[String]] = []
    var views: [ViewUse] = []
    var lifecycle: [Lifecycle] = []
    var references: [Reference] = []
    /// 이 멤버가 참이면 함께 참인 이름 사슬이에요.
    var requirements: [[String]] = []
  }

  /// 이름 사슬을 쓴 곳이에요.
  struct Reference {
    let chain: [String]
    let gates: [[String]]
    let spot: Spot
  }

  /// 뷰나 헬퍼를 놓은 자리예요.
  enum Spot {
    /// `sheet`나 `navigationDestination`이 띄우는 것이에요. 값은 그 노드의 종류예요.
    case opened(String)
    /// 멤버의 본문 전체예요. 멤버를 띄우면 이것을 띄우는 거예요.
    case whole
    /// 다른 뷰와 나란히 놓거나 목록과 수정자에 넣은 조각이에요.
    case piece
  }

  /// `Button(...)`처럼 대문자 이름을 불러 값을 만든 곳이에요.
  struct ViewUse {
    let type: String
    /// `accessibilityLabel`에 준 문자열이에요. 없으면 첫 인자로 준 문자열이에요.
    let label: String?
    /// `action:` 인자나 첫 후행 클로저 안의 이름 사슬이에요.
    let actions: [[String]]
    /// 이 값을 보여 줄지 정하는 `if` 조건과 `disabled` 인자 안의 이름 사슬이에요.
    let reads: [[String]]
    /// 이 자리를 보려면 참이어야 하는 이름 사슬이에요.
    let gates: [[String]]
    var spot: Spot
    /// 따로 띄우면 그 노드의 종류예요.
    var opensAs: String? {
      if case .opened(let kind) = spot { kind } else { nil }
    }
  }

  /// 버튼 없이 메서드를 부르는 수정자나 `Binding`의 `set`이에요.
  struct Lifecycle {
    /// 언제 불리는지를 사람이 읽는 말로 적은 거예요.
    let when: String
    let uses: [[String]]
    let gates: [[String]]
  }
}
