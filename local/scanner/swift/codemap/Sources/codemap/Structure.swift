/// 코드에서 읽은 맵의 구조예요. PDD 서버는 이 모양의 JSON만 받아요.
///
/// 다른 언어의 코드를 읽는 스캐너도 같은 모양을 내놓으면 서버를 그대로 써요.
struct Structure: Encodable {
  /// 원격 플래그와 이벤트를 적는 enum의 이름이에요. case가 하나씩이고 원시 값이 원격에서 쓰는 키예요.
  static let signalTypes: Set<String> = [flagType, eventType]
  static let flagType = "Flag"
  static let eventType = "Event"

  var nodes: [Node] = []
  var links: [Link] = []
  /// 테스트 코드에서 찾은 테스트를 `스위트/이름`으로 적어요.
  var tests: [String] = []
  var results: TestResults?
  var flags: [Signal] = []
  var events: [Signal] = []

  struct Node: Encodable {
    /// 코드 위치를 가리키는 이름이에요. `product/map.json`이 `code`에 이 값을 적어 설명을 붙여요.
    let anchor: String
    /// `entry`, `screen`, `overlay`, `element`, `process`, `external` 가운데 하나예요.
    let kind: String
    let name: String
    /// 요소가 놓인 화면이나 위에 뜨는 화면의 anchor예요.
    var parent: String?
    /// 이 노드를 끄는 원격 플래그예요.
    var flags: [String]?
    /// 이 노드가 남기는 이벤트예요.
    var events: [String]?
  }

  /// `Flag`나 `Event`의 case 하나와 코드에서 그 case를 쓴 곳이에요.
  struct Signal: Encodable {
    let name: String
    let key: String
    var uses: [Place] = []
  }

  struct Place: Encodable {
    let file: String
    let line: Int
  }

  struct Link: Encodable, Equatable {
    let from: String
    let target: String
    /// `navigate`, `trigger`, `data` 가운데 하나예요.
    let kind: String
    var when: String?

    private enum CodingKeys: String, CodingKey {
      case from
      case target = "to"
      case kind
      case when
    }
  }
}
