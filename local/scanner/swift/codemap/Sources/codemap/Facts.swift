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
  }

  /// `onChange`의 클로저나 `Binding`의 `set` 안에서 쓴 이름 사슬이에요.
  struct Lifecycle {
    /// `of:`에 준 식이나 `get`이 돌려주는 식이에요.
    let subject: String?
    let uses: [[String]]
  }
}
