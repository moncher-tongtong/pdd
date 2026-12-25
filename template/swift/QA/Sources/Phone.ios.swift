import CoreLocation
import Synchronization
import XCTest

/// 시뮬레이터에 깔린 진짜 앱을 사용자처럼 다뤄요. 앱은 진짜 서버에 이어져 있어요.
///
/// 보이는 글자로 찾아 눌러요. 찾는 것이 없거나 꺼져 있으면 5초까지 기다렸다가 보이는 글자와 서버와 주고받은 것, 화면 이미지의
/// 경로를 적어 던져요.
@MainActor
final class Phone {
  /// 글은 한 줄이에요. 실패를 간추리는 도구가 첫 줄만 남겨요.
  struct Problem: Error, CustomStringConvertible {
    /// 시나리오의 줄이에요.
    let line: Int
    let description: String

    init(line: Int, _ parts: [String]) {
      self.line = line
      description = parts.joined(separator: " ").replacing(/\s*\n\s*/, with: " ⏎ ")
    }
  }

  /// 이미 실패를 적어서 더 할 일이 없어요.
  struct Stopped: Error {}

  enum Direction {
    case up, down, left, right
  }

  /// 앱이 쓰는 진짜 서버예요. 앱을 켜기 전에 데이터를 넣거나 다른 사용자가 되어 부를 때 `ApiClient(server: phone.server)`로
  /// 써요. `disconnect`한 동안에도 닿아요.
  let server: URL
  /// 앱과 같은 사람으로 부르는 `server`예요. 앱이 보낸 머리글을 붙이니 서버에서 받은 것이 화면에 보인 다음에 써요.
  let serverAsUser: URL
  private unowned let test: Scenario
  private let name: String
  private let mac: Mac
  private let app: XCUIApplication = .init()
  private let system: XCUIApplication = .init(bundleIdentifier: "com.apple.springboard")
  /// 지금 하는 일을 시킨 시나리오의 줄이에요.
  private var line: Int { test.line.withLock(\.self) }
  /// 마지막으로 한 일 다음에 화면을 확인했어요.
  private var isChecked = false
  /// 위에 뜬 창이 가리기 전에 마지막으로 읽은 화면이에요.
  private var behind: Sight?
  /// 그 화면을 가린 시트예요. 알림창이나 메뉴가 뜨면 시트도 가려져요.
  private var sheet: Sight?
  /// 스스로 끄지 않았으면 떠 있어야 해요.
  private var isOpen = false

  init(for test: Scenario) async throws {
    Self.shortenIdleWaits
    self.test = test
    name = test.name.filter { !"-[]".contains($0) }.replacing(" ", with: "-")
    mac = try Mac()
    // 떨어진 앞 시나리오가 답하지 않은 창은 앱을 지워도 남아요.
    let window = system.alerts.firstMatch
    if window.exists {
      window.buttons.firstMatch.tap()
    }
    let runner = Bundle.main.bundleIdentifier ?? ""
    let addresses = try await mac.fresh(runner.replacing(".qa.xctrunner", with: ""))
    server = addresses.server
    serverAsUser = addresses.serverAsUser
    // 두면 Xcode가 창에 아무 단추나 눌러 답하고 하던 일을 이어서 해요.
    test.addUIInterruptionMonitor(withDescription: "허락을 묻는 창") { [weak self] _ in
      if let self, let question {
        let problem = Problem(
          line: line,
          ["허락을 묻는 창에 답하지 않고 다른 일을 했어요. `allow`나 `refuse`로 먼저 답해요: \(question)"],
        )
        test.record(XCTIssue(
          type: .assertionFailure,
          compactDescription: problem.description,
          associatedError: problem,
        ))
      }
      return false
    }
  }

  /// 화면에 드러나지 않은 문제가 없는지 봐요. `Scenario`가 마지막에 불러요.
  func finish() async throws {
    guard !hasDied else { throw await problem("앱이 꺼졌어요.") }
    guard isChecked else {
      throw await problem("마지막으로 한 일 다음에 확인한 것이 없어요. `shows`나 `hides`로 끝내요.")
    }
    guard question == nil else { throw await problem("허락을 묻는 창에 답하지 않고 끝났어요.") }
    if let hidden = try await mac.finish() {
      throw Problem(line: line, [hidden])
    }
    // 이렇게 꺼야 앱이 돌린 코드가 커버리지에 남아요.
    app.terminate()
  }
}

// MARK: - 켜고 끄기

extension Phone {
  /// 앱을 켜요. 꺼져 있던 앱이면 저장한 것이 남은 채로 다시 켜져요.
  func open(line: Int = #line) async throws {
    try begin(line)
    app.launch()
    isOpen = true
  }

  /// 앱을 앱 전환기에서 밀어 올린 것처럼 완전히 꺼요.
  func quit(line: Int = #line) async throws {
    try begin(line)
    app.terminate()
    isOpen = false
  }

  /// 앱을 지웠다 다시 깔아요. 저장한 것과 허락한 것, `SKTestSession`이 꾸민 가게는 사라지고 키체인과 서버에 둔 것은 남아요.
  func reinstall(line: Int = #line) async throws {
    try await quit(line: line)
    try await mac.reinstall()
  }

  /// 앱을 켜 둔 채 홈 화면으로 나가요.
  func leave(line: Int = #line) async throws {
    try begin(line)
    XCUIDevice.shared.press(.home)
    try await retry { [self] in
      guard app.state != .runningForeground else { throw Sight.Miss(reason: "앱이 아직 앞에 있어요.") }
    }
  }

  /// 나갔던 앱으로 돌아와요.
  func comeBack(line: Int = #line) async throws {
    try begin(line)
    app.activate()
    try await comesFront()
  }

  /// `shop://note/3`이나 웹 링크를 다른 앱에서 누른 것처럼 열어요. 앱이 꺼져 있으면 켜져요.
  func open(_ link: String, line: Int = #line) async throws {
    try begin(line)
    guard let url = URL(string: link) else { throw Problem(line: line, ["링크가 아니에요: \(link)"]) }
    XCUIDevice.shared.system.open(url)
    try await comesFront()
  }

  private func comesFront() async throws {
    try await retry(for: .seconds(15)) { [self] in
      guard app.state == .runningForeground else { throw Sight.Miss(reason: "앱이 앞에 나오지 않았어요.") }
    }
    isOpen = true
  }
}

// MARK: - 손가락

extension Phone {
  /// 단추, 토글, 링크, 탭, 목록의 줄을 눌러요. 같은 글자가 여럿이면 `row`에 그 줄이나 카드, 막대의 제목을 줘요. 그러면 줄을 옆으로
  /// 밀어야 나오는 단추도 눌러요.
  func press(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    try begin(line)
    if let row, try await opensSwipe(label, in: row) {
      return
    }
    try await touch(label, in: row).tap()
  }

  func doublePress(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    try begin(line)
    try await touch(label, in: row, isPicture: true).doubleTap()
  }

  /// 길게 눌러요. 메뉴가 뜨면 `press`로 골라요.
  func hold(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    try begin(line)
    try await touch(label, in: row, isPicture: true).press(forDuration: 1)
  }

  /// 메뉴나 바퀴로 고르는 것에서 `option`을 골라요. 항목이 이미 펼쳐져 있으면 `press`로 눌러요.
  func choose(
    _ option: String,
    from label: String,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    try begin(line)
    let (item, before) = try await settled { try $0.find(label, in: row) }
    if let wheel = before.items.first(where: { $0.type == .pickerWheel && $0.isSame(as: item) }) {
      return try await element(wheel).adjust(toPickerWheelValue: option)
    }
    try await touch(label, in: row).tap()
    let (_, point) = try await reach(option) { sight in
      // 지금 고른 값은 누르기 전에도 그 줄에 적혀 있어요.
      let new = sight.items.first { one in
        one.isPressable && one.isNamed(option)
          && !before.items.contains { $0.label == one.label && $0.frame.size == one.frame.size }
      }
      guard let new else { throw Sight.Miss(reason: "고를 것이 나오지 않았어요: \(option).") }
      return new
    }
    finger(point).tap()
  }

  /// `row`를 길게 누른 채 끌어서 `other`의 자리에 놓아요. 목록의 차례를 바꾸거나 다른 칸으로 옮길 때 써요.
  func move(_ row: String, to other: String, line: Int = #line) async throws {
    try begin(line)
    let (item, sight) = try await settled { try $0.find(row, in: nil) }
    let target = try await settled { try $0.find(other, in: nil) }.0
    // 편집하는 목록은 줄의 끝에 있는 손잡이로만 옮겨요.
    let handle = sight.items.first { one in
      one.type == .button && one.label.hasSuffix(item.label) && one.label != item.label
        && abs(one.frame.midY - item.frame.midY) < 5
    }
    let start = (handle ?? item).frame.center
    let isDown = target.frame.midY > item.frame.midY
    let end = CGPoint(
      x: handle == nil ? target.frame.midX : start.x,
      y: isDown ? target.frame.maxY - 4 : target.frame.minY + 4,
    )
    finger(start).press(
      forDuration: handle == nil ? 1 : 0.3,
      thenDragTo: finger(end),
      withVelocity: .slow,
      thenHoldForDuration: 0.5,
    )
  }

  /// 옆으로 넘기는 카드나 쪽을 한 번 밀어요. 글자가 작아도 그 글자에서 시작해 넘어갈 만큼 밀어요.
  func swipe(_ label: String, _ direction: Direction, line: Int = #line) async throws {
    try begin(line)
    let (item, sight) = try await settled { try $0.find(label, in: nil, isPicture: true) }
    let way: CGVector =
      switch direction {
      case .up: .init(dx: 0, dy: -1)
      case .down: .init(dx: 0, dy: 1)
      case .left: .init(dx: -1, dy: 0)
      case .right: .init(dx: 1, dy: 0)
      }
    let start = item.frame.point(CGPoint(x: 0.5 - way.dx * 0.35, y: 0.5 - way.dy * 0.35))
    let end = CGPoint(
      x: start.x + way.dx * sight.screen.width * 0.4,
      y: start.y + way.dy * sight.screen.height * 0.4,
    )
    slip(from: start, to: end.clamped(to: sight.screen.insetBy(dx: 8, dy: 8)), isThrown: true)
  }

  /// 손가락 하나로 긋거나 끌어요. `start`와 `end`는 왼쪽 위가 `(0, 0)`이고 오른쪽 아래가 `(1, 1)`이에요.
  func drag(
    _ label: String,
    from start: CGPoint,
    to end: CGPoint,
    line: Int = #line,
  ) async throws {
    try begin(line)
    let frame = try await settled { try $0.find(label, in: nil, isPicture: true) }.0.frame
    slip(from: frame.point(start), to: frame.point(end))
  }

  /// 두 손가락으로 벌리거나 오므려요. `scale`이 1보다 크면 벌려요.
  func pinch(_ label: String, by scale: CGFloat, line: Int = #line) async throws {
    try begin(line)
    try await element(label).pinch(withScale: scale, velocity: scale > 1 ? 2 : -2)
  }

  /// 두 손가락으로 돌려요. 시계 방향으로 몇 도인지예요.
  func rotate(_ label: String, by degrees: Double, line: Int = #line) async throws {
    try begin(line)
    try await element(label).rotate(degrees * .pi / 180, withVelocity: degrees > 0 ? 1 : -1)
  }

  /// 슬라이더를 0과 1 사이의 자리로 밀어요.
  func slide(_ label: String, to position: CGFloat, line: Int = #line) async throws {
    try begin(line)
    try await element(label).adjust(toNormalizedSliderPosition: position)
  }

  /// 화면을 끌어내려 새로 고쳐요.
  func pullDown(line: Int = #line) async throws {
    try begin(line)
    try await retry { [self] in
      guard let list = try look().list else { throw Sight.Miss(reason: "끌어내릴 목록이 없어요.") }
      drag(in: list, by: list.height * 0.8)
    }
  }

  /// 목록을 내려 가며 이 글자를 찾아요. 끝까지 없으면 위로도 찾아요.
  func scroll(to label: String, line: Int = #line) async throws {
    try begin(line)
    for direction in [-0.7, 0.7] {
      var last = [String]()
      while true {
        let sight = try await still()
        if sight.items.contains(where: { $0.isNamed(label) }) {
          _ = try await touch(label, in: nil, evenIfOff: true)
          return
        }
        guard let list = sight.list, sight.items.map(\.label) != last else { break }
        last = sight.items.map(\.label)
        drag(in: list, by: list.height * direction)
      }
    }
    throw await problem("끝까지 내리고 올려도 없어요: \(label).")
  }
}

// MARK: - 적기

extension Phone {
  /// 칸에 적힌 것을 지우고 새로 적어요. `label`은 칸의 이름, 안내 글, 같은 줄에 있는 글자예요. 끝에 `\n`이 있으면 엔터를
  /// 쳐요. 날짜와 시각을 고르는 칸에는 `2027-01-10`, `09:30`, `2027-01-10 09:30`처럼 적어요.
  func type(
    _ text: String,
    into label: String,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    try begin(line)
    let (field, point) = try await reach(label) { sight in
      let field = try sight.field(label, in: row)
      guard field.isEnabled else { throw Sight.Miss(reason: "꺼져 있어서 적을 수 없어요: \(label).") }
      return field
    }
    if field.type == .datePicker {
      return try await pickDate(text, into: label, in: row)
    }
    finger(point).tap()
    let focused = app.descendants(matching: .any)
      .matching(NSPredicate(format: "hasKeyboardFocus == true")).firstMatch
    try await retry {
      guard focused.exists else { throw Sight.Miss(reason: "칸을 눌러도 적을 수 없어요: \(label).") }
    }
    let (_, sight) = try await settled { try $0.field(label, in: row) }
    try await retry { [self] in
      let value = focused.value as? String ?? ""
      guard !value.isEmpty, value != focused.placeholderValue else { return }
      app.typeKey("a", modifierFlags: .command)
      app.typeText(XCUIKeyboardKey.delete.rawValue)
      throw Sight.Miss(reason: "적혀 있던 것이 지워지지 않아요: \(label).")
    }
    app.typeText(text)
    // Xcode가 적으면 키보드가 잠깐 내려가요. 그동안에는 키보드에 가리는 단추도 눌려요.
    try await retry { [self] in
      let isBack = try !sight.hasKeyboard || !focused.exists || look().hasKeyboard
      guard isBack else { throw Sight.Miss(reason: "적고 나서 키보드가 다시 올라오지 않아요: \(label).") }
    }
  }
}

// MARK: - 확인하기

extension Phone {
  /// 이 글자가 나올 때까지 기다려요. `press`처럼 글자 전체가 같아야 해요. 막대나 키보드에 가렸거나 화면 밖에 있으면 보이는
  /// 것이 아니에요.
  func shows(
    _ text: String,
    in row: String? = nil,
    within limit: Duration = .seconds(5),
    line: Int = #line,
  ) async throws {
    try note(line)
    try await retry(for: limit) { [self] in
      let sight = try look()
      let named = sight.items.filter { $0.isNamed(text) && !$0.isDecoration }
      guard !named.isEmpty
      else { throw Sight.Miss(reason: "‘\(text)’ 글자가 보이지 않아요.\(sight.hint(for: text))") }
      let shown = try (row.map { try sight.seen(text, in: $0) } ?? sight.visible(named, text))
        .filter { !$0.isWrittenOver(text) }
      guard !shown.isEmpty
      else { throw Sight.Miss(reason: "칸에 적은 글이 남아 있어서 안내 글 ‘\(text)’ 쪽은 보이지 않아요.") }
      // 탭에 붙은 숫자는 앱이 바꾸는 글자예요.
      guard shown.contains(where: { !$0.isTab || $0.value == text }) else {
        throw Sight.Miss(reason: "‘\(text)’ 글자가 탭의 이름으로만 보여요. 그 탭의 화면에 있는 글자로 확인해요.")
      }
    }
    isChecked = true
  }

  /// 이 글자나 `accessibilityIdentifier`가 사라질 때까지 기다려요. 다른 글자의 일부로 남아 있어도 사라진 것이 아니에요.
  func hides(
    _ text: String,
    within limit: Duration = .seconds(5),
    line: Int = #line,
  ) async throws {
    try note(line)
    try await retry(for: limit) { [self] in
      let sight = try look()
      guard !sight.has(text) else { throw Sight.Miss(reason: "‘\(text)’ 글자가 사라지지 않았어요.") }
      guard ![behind, sheet].contains(where: { $0?.has(text) == true }) else {
        throw Sight.Miss(
          reason: "위에 뜬 창 뒤에 ‘\(text)’ 글자가 남아 있어도 알 수 없어요. 그 창을 먼저 닫아요. 닫을 수 없거나 뒤에도 있는 글자면, 그 창에 새로 나온 글자를 `shows`로 봐요."
        )
      }
    }
    isChecked = true
  }

  /// `text`가 `other`보다 위에 나올 때까지 기다려요. 목록의 차례를 볼 때 써요.
  func shows(_ text: String, above other: String, line: Int = #line) async throws {
    try note(line)
    try await retry { [self] in
      let sight = try look()
      let places = try [text, other].map { try sight.seen($0, in: nil)[0].frame }
      guard places[0].midY < places[1].midY
      else { throw Sight.Miss(reason: "‘\(text)’보다 ‘\(other)’ 쪽이 위에 있어요.") }
    }
    isChecked = true
  }

  /// 토글이 켜져 있거나 꺼져 있을 때까지, 탭이나 나란히 놓고 고르는 단추면 골라져 있거나 아닐 때까지 기다려요.
  func shows(
    _ label: String,
    isOn: Bool,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    try note(line)
    try await retry { [self] in
      let sight = try look()
      let item = try sight.find(label, in: row)
      guard isOn || sight.isChoice(item)
      else { throw Sight.Miss(reason: "켜고 끄는 것인지 알 수 없어요: \(label). 켜진 것을 `isOn: true`로 확인해요.") }
      guard item.isOn == isOn
      else { throw Sight.Miss(reason: isOn ? "켜져 있지 않아요: \(label)." : "꺼져 있지 않아요: \(label).") }
    }
    isChecked = true
  }

  /// 버튼이나 칸이 있지만 꺼져 있을 때까지 기다려요.
  func disables(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    try note(line)
    try await retry { [self] in
      guard try !look().find(label, in: row).isEnabled
      else { throw Sight.Miss(reason: "켜져 있어요: \(label).") }
    }
    isChecked = true
  }

  /// 지도나 그림처럼 글자로 알 수 없는 것이 `action`을 하고 나서 달라져 보이는지 봐요.
  func changes(
    _ label: String,
    line: Int = #line,
    by action: () async throws -> Void,
  ) async throws {
    try note(line)
    let before = try await picture(of: label)
    let hadKeyboard = try look().hasKeyboard
    try await action()
    try note(line)
    let after = try await picture(of: label)
    guard try look().hasKeyboard == hadKeyboard else {
      throw await problem("키보드가 나오거나 들어가서 달라져 보여요. 앞뒤로 키보드를 똑같이 두고 견줘요: \(label).")
    }
    guard before.differs(from: after) else {
      throw await problem("하고 나서도 똑같이 보여요: \(label).")
    }
    isChecked = true
  }
}

// MARK: - 앱 밖의 일

extension Phone {
  /// 위치, 카메라, 알림처럼 시스템이 허락을 묻는 창에서 허락해요.
  func allow(line: Int = #line) async throws {
    try await answer(line) { $0[1] }
  }

  /// 시스템이 허락을 묻는 창에서 거절해요.
  func refuse(line: Int = #line) async throws {
    // 거절은 단추가 나란하면 앞에, 위아래로 쌓였으면 맨 아래에 있어요.
    try await answer(line) { $0[0].frame.midY == $0[1].frame.midY ? $0[0] : $0[$0.count - 1] }
  }

  private func answer(
    _ line: Int,
    _ choice: @escaping @MainActor ([XCUIElement]) -> XCUIElement,
  ) async throws {
    try begin(line)
    let alert = system.alerts.firstMatch
    try await retry {
      guard alert.exists else { throw Sight.Miss(reason: "허락을 묻는 창이 뜨지 않았어요.") }
    }
    let title = alert.label
    var last = CGRect.null
    try await retry {
      guard alert.exists, alert.label == title else { return }
      // 창이 뜨는 동안 누르면 빈 곳을 눌러요.
      let button = choice(alert.buttons.allElementsBoundByIndex)
      let frame = button.frame
      if frame == last {
        button.tap()
      }
      last = frame
      throw Sight.Miss(reason: "허락을 묻는 창이 닫히지 않았어요.")
    }
  }

  /// 이 기기가 있는 곳을 바꿔요.
  func stand(atLatitude latitude: Double, longitude: Double, line: Int = #line) async throws {
    try begin(line)
    XCUIDevice.shared.location = XCUILocation(
      location: CLLocation(latitude: latitude, longitude: longitude)
    )
  }

  /// 서버가 보낸 것처럼 푸시를 받아요. `data`는 앱이 `userInfo`에서 읽는 값이에요.
  func receive(_ body: String, data: [String: String] = [:], line: Int = #line) async throws {
    try begin(line)
    var payload: [String: Any] = data
    payload["aps"] = ["alert": ["title": name, "body": body], "sound": "default"]
    try await mac.push(JSONSerialization.data(withJSONObject: ["payload": payload]))
  }

  /// 화면 위에 내려온 알림을 눌러요. 앱이 꺼져 있었으면 켜져요.
  func pressBanner(_ text: String, line: Int = #line) async throws {
    try begin(line)
    try await banner(text).tap()
    try await comesFront()
  }

  /// 화면 위에 알림이 내려올 때까지 기다려요.
  func showsBanner(_ text: String, line: Int = #line) async throws {
    try note(line)
    _ = try await banner(text)
    isChecked = true
  }

  private func banner(_ text: String) async throws -> XCUIElement {
    let banner = system.descendants(matching: .any)
      .matching(identifier: "NotificationShortLookView")
      .matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    try await retry(for: .seconds(10)) {
      guard banner.exists else {
        throw Sight.Miss(reason: "알림이 내려오지 않았어요: \(text). 알림을 허락했는지, 앱이 앞에 있을 때도 보여 주는지 봐요.")
      }
    }
    return banner
  }

  /// 떠 있는 얼굴 인식에 등록한 얼굴이나 다른 사람의 얼굴을 대요. 틀린 다음에 다시 대면 시스템이 띄운 창에서 다시 시도를 누르고 대요.
  /// 그만두려면 `refuse`를 불러요.
  func showFace(isRight: Bool, line: Int = #line) async throws {
    try begin(line)
    // 가운데가 줄을 바꾸지 않는 빈칸이에요.
    let asking = system.staticTexts["Face\u{a0}ID"].firstMatch
    let again = system.alerts.buttons.firstMatch
    if again.exists {
      again.tap()
    } else {
      try await retry {
        guard asking.exists else { throw Sight.Miss(reason: "얼굴 인식이 뜨지 않았어요.") }
      }
    }
    try await mac.showFace(isRight: isRight)
    if !isRight {
      // 다시 하겠는지 묻는 창은 조금 뒤에 떠요.
      _ = again.waitForExistence(timeout: 5)
    }
  }

  /// 떠 있는 사진 보관함에서 첫 사진을 골라요.
  func pickPhoto(line: Int = #line) async throws {
    try begin(line)
    let photo = app.images.matching(identifier: "PXGGridLayout-Info").firstMatch
    try await retry(for: .seconds(15)) {
      guard photo.exists, photo.isHittable else { throw Sight.Miss(reason: "사진 보관함이 뜨지 않았어요.") }
    }
    photo.tap()
  }

  /// 앱이 서버에 닿지 못하게 해요. 이어져 있던 것도 끊겨요. `reconnect`하기 전에 앱이 서버를 한 번은 불러야 해요.
  func disconnect(line: Int = #line) async throws {
    try begin(line)
    try await mac.connect(false)
  }

  func reconnect(line: Int = #line) async throws {
    try begin(line)
    try await mac.connect(true)
  }
}

// MARK: - 읽고 기다리기

extension Phone {
  /// Xcode는 손을 댈 때마다 움직이는 것이 모두 멈추기를 1분까지 기다려요. 기다리는 표시가 돌고 있으면 한 번 누르는 데 1분씩 걸려서
  /// 1초까지만 기다리게 해요. 공개된 방법이 없어서 시험 도구의 함수를 바꿔요. 그 함수가 없는 Xcode에서는 느릴 뿐 그대로 돌아요.
  private static let shortenIdleWaits: Void = {
    let ask = Selector(("_notifyWhenAnimationsAreIdle:"))
    let wait = Selector(("waitForQuiescenceIncludingAnimationsIdle:isPreEvent:"))
    let process: AnyClass? = NSClassFromString("XCUIApplicationProcess")
    guard
      class_getInstanceMethod(process, ask) != nil,
      let method = class_getInstanceMethod(process, wait)
    else { return }
    let short: @convention(block) (NSObject, Bool, Bool) -> Void = { process, _, isBefore in
      guard isBefore else { return }
      let still = XCTestExpectation()
      let answer: @convention(block) () -> Void = { still.fulfill() }
      process.perform(ask, with: answer)
      _ = XCTWaiter().wait(for: [still], timeout: 1)
    }
    method_setImplementation(method, imp_implementationWithBlock(short))
  }()

  private func begin(_ line: Int) throws {
    try note(line)
    isChecked = false
  }

  private func note(_ line: Int) throws {
    // Xcode의 함수는 실패를 던지지 않고 적기만 해요.
    guard test.testRun?.totalFailureCount == 0 else { throw Stopped() }
    test.line.withLock { $0 = line }
  }

  /// 켜 둔 앱이 스스로 꺼졌어요.
  private var hasDied: Bool { isOpen && app.state == .notRunning }

  func look() throws -> Sight {
    guard !hasDied else { throw Sight.Miss(reason: "앱이 꺼졌어요.") }
    guard isOpen else { throw Problem(line: line, ["앱을 켜지 않았어요. `open()`을 먼저 불러요."]) }
    let sight = try Sight(app.snapshot())
    if !sight.isCovered {
      behind = sight
      sheet = nil
    } else if sight.isSheet {
      sheet = sight
    }
    return sight
  }

  /// 될 때까지 되풀이하고 시간이 다 되면 마지막 까닭을 던져요.
  func retry<Answer: Sendable>(
    for limit: Duration = .seconds(5),
    _ attempt: @escaping @MainActor () throws -> Answer,
  ) async throws -> Answer {
    let deadline = ContinuousClock.now + limit
    while true {
      switch await unseen(attempt) {
      case .success(let answer): return answer
      case .failure(let error):
        guard let miss = error as? Sight.Miss else { throw error }
        guard ContinuousClock.now < deadline, !hasDied else { throw await problem(miss.reason) }
        try await Task.sleep(for: .milliseconds(100))
      }
    }
  }

  /// 던져도 넘어갈 일을 XCTest가 보지 못하는 태스크에서 해요. XCTest는 `throws(ApiError)`로 던진 것을 놓쳐요. 그 앞에 본 오류가 있으면
  /// 그것을 떨어진 까닭으로 적어요.
  private func unseen<Answer: Sendable>(
    _ work: @escaping @MainActor () throws -> Answer
  ) async -> Result<Answer, any Error> {
    // swiftlint:disable:next task_detached - 관찰하던 태스크를 물려받으면 XCTest가 봐요.
    await Task.detached { @MainActor in Result(catching: work) }.value
  }

  /// 찾은 것이 멈춰 있을 때까지 기다려요. 움직이는 동안 누르면 빈 곳을 눌러요.
  func settled(
    _ find: @escaping @MainActor (Sight) throws -> Sight.Item
  ) async throws -> (Sight.Item, Sight) {
    var last = [CGRect]()
    return try await retry { [self] in
      let sight = try look()
      let item = try find(sight)
      // 키보드가 올라오고 있으면 찾은 것은 그대로여도 곧 가려져요.
      let now = [item.frame] + sight.covers.map(\.frame)
      defer { last = now }
      guard now == last else { throw Sight.Miss(reason: "계속 움직이고 있어요: \(item.label).") }
      return (item, sight)
    }
  }

  func still() async throws -> Sight {
    var last: [CGRect]?
    return try await retry { [self] in
      let sight = try look()
      let frames = sight.items.map(\.frame)
      defer { last = frames }
      guard frames == last else { throw Sight.Miss(reason: "화면이 계속 움직이고 있어요.") }
      return sight
    }
  }

  func finger(_ point: CGPoint) -> XCUICoordinate {
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: point.x, dy: point.y))
  }

  /// 화면 밖에 있거나 가렸으면 스크롤해서 꺼내고 손가락을 댈 자리를 함께 돌려줘요. `isWhole`이면 가장자리까지 모두 꺼내요.
  func reach(
    _ label: String,
    isWhole: Bool = false,
    _ find: @escaping @MainActor (Sight) throws -> Sight.Item,
  ) async throws -> (Sight.Item, CGPoint) {
    var last: CGPoint?
    while true {
      let (item, sight) = try await settled(find)
      let point = sight.point(of: item, named: label)
      let room = sight.room(for: item)
      let list = sight.list(around: item)
      let need = isWhole && item.frame.height < room.height
        ? item.frame
        : CGRect(origin: point, size: .zero)
      // 떠 있는 것과 겹쳤는데 더 스크롤되지 않으면 그대로 대요. 어느 쪽이 위에 그려졌는지는 알 수 없어요.
      let clear = point == last ? room : list.map(room.intersection) ?? room
      if clear.contains(need) {
        return (item, point)
      }
      guard point != last, let list else {
        throw await problem(
          sight.hasKeyboard
            ? "키보드에 가렸고 스크롤해도 나오지 않아요: \(label). 앱에 키보드를 내리는 방법이 있어야 해요."
            : "화면 밖에 있거나 가려졌고 스크롤해도 나오지 않아요: \(label)."
        )
      }
      last = point
      let isAcross = clear.minY <= need.minY && need.maxY <= clear.maxY
      let hiding = item.scrolls.first { scroll in
        scroll.intersects(list) && (
          isAcross
            ? need.minX < scroll.minX || scroll.maxX < need.maxX
            : need.minY < scroll.minY || scroll.maxY < need.maxY
        )
      }
      let area = (hiding ?? list).intersection(list)
      if isAcross {
        let distance = max(-area.width * 0.7, min(area.midX - point.x, area.width * 0.7))
        slip(
          from: CGPoint(x: area.midX - distance / 2, y: area.midY),
          to: CGPoint(x: area.midX + distance / 2, y: area.midY),
        )
      } else {
        drag(
          in: area,
          by: max(-area.height * 0.7, min(area.midY - need.midY, area.height * 0.7)),
        )
      }
    }
  }

  /// 손가락을 댈 자리예요.
  private func touch(
    _ label: String,
    in row: String?,
    evenIfOff: Bool = false,
    isPicture: Bool = false,
  ) async throws -> XCUICoordinate {
    let (_, point) = try await reach(label) { sight in
      let item = try sight.find(label, in: row, isPicture: isPicture)
      guard item.isEnabled || evenIfOff
      else { throw Sight.Miss(reason: "꺼져 있어서 누를 수 없어요: \(label).") }
      return item
    }
    return finger(point)
  }

  /// 목록을 `distance`만큼 위나 아래로 끌어요. 줄이나 지도를 건드리지 않게 왼쪽 끝을 잡아요.
  private func drag(in scroll: CGRect, by distance: CGFloat) {
    slip(
      from: CGPoint(x: scroll.minX + 8, y: scroll.midY - distance / 2),
      to: CGPoint(x: scroll.minX + 8, y: scroll.midY + distance / 2),
    )
  }

  /// 손가락을 대고 끌어요. `isThrown`이 아니면 놓은 뒤에 화면이 미끄러지지 않게 끝에서 잠깐 멈춰요.
  func slip(from start: CGPoint, to end: CGPoint, isThrown: Bool = false) {
    finger(start).press(
      forDuration: 0,
      thenDragTo: finger(end),
      withVelocity: .fast,
      thenHoldForDuration: isThrown ? 0 : 0.3,
    )
  }

  /// 줄을 옆으로 밀어 나온 단추를 눌러요. 밀지 않아도 있거나 밀어도 없으면 하지 않아요.
  private func opensSwipe(_ label: String, in row: String) async throws -> Bool {
    let find = { @MainActor (sight: Sight) in
      let named = sight.items.filter { $0.isNamed(row) && $0.row != nil }
      return try named.first ?? sight.find(row, in: nil)
    }
    let (item, sight) = try await settled(find)
    guard item.row != nil, case .failure = await unseen({ try sight.find(label, in: row) })
    else { return false }
    for (start, end) in [(0.7, 0.35), (0.3, 0.65)] {
      guard let cell = try await reach(row, find).0.row else { return false }
      slip(
        from: cell.point(CGPoint(x: start, y: 0.5)),
        to: cell.point(CGPoint(x: end, y: 0.5)),
      )
      let found = try await still().items.first { one in
        one.isPressable && one.isNamed(label) && abs(one.frame.midY - cell.midY) < cell.height / 2
      }
      if let found {
        finger(found.frame.center).tap()
        return true
      }
    }
    return false
  }

  /// 두 손가락은 자리로 댈 수 없어서 찾은 것과 같은 자리에 있는 것을 Xcode에서 다시 찾아요.
  func element(_ label: String) async throws -> XCUIElement {
    try await element(reach(label) { try $0.find(label, in: nil, isPicture: true) }.0)
  }

  func element(_ item: Sight.Item) async throws -> XCUIElement {
    let same = app.descendants(matching: item.type)
      .matching(NSPredicate(
        format: "label == %@ AND identifier == %@",
        item.label,
        item.identifier,
      ))
      .allElementsBoundByIndex.first { $0.frame.insetBy(dx: -1, dy: -1).contains(item.frame) }
    guard let same else { throw await problem("찾았는데 사라졌어요: \(item.label).") }
    return same
  }

  private func picture(of label: String) async throws -> Picture {
    let element = try await element(label)
    var last: (picture: Picture, since: ContinuousClock.Instant)?
    return try await retry(for: .seconds(10)) {
      let now = Picture(element.screenshot().image)
      if last?.picture.differs(from: now) != false {
        last = (now, .now)
      }
      // 지도의 타일이나 사진은 빈 채로 1초 가까이 가만히 있다가 떠요.
      guard let last, last.since.duration(to: .now) > .seconds(1.5)
      else { throw Sight.Miss(reason: "그림이 계속 바뀌고 있어요: \(label). 스스로 움직이는 그림이면 글자로 확인해요.") }
      return now
    }
  }
}

// MARK: - 알리기

extension Phone {
  private static let root: URL = .init(filePath: #filePath)
    .deletingLastPathComponent() // Sources 폴더
    .deletingLastPathComponent() // QA 폴더
    .deletingLastPathComponent() // 저장소 루트

  private func save(_ screenshot: XCUIScreenshot, to path: String) throws {
    let file = Self.root.appending(path: path)
    try FileManager.default.createDirectory(
      at: file.deletingLastPathComponent(),
      withIntermediateDirectories: true,
    )
    try screenshot.pngRepresentation.write(to: file)
  }

  /// 앱이 허락을 묻는 창의 글이에요. 앱과 상관없는 시스템의 창은 치지 않아요.
  private var question: String? {
    let window = system.alerts.firstMatch
    guard isOpen, window.exists, window.label.contains(app.label) else { return nil }
    return window.label
  }

  func problem(_ reason: String) async -> Problem {
    var parts = [reason]
    let alert = system.alerts.firstMatch
    if alert.exists {
      parts.append("[시스템이 묻고 있어요. `allow`나 `refuse`로 답해요] \(alert.label)")
    }
    if hasDied, let crash = try? await mac.crash() {
      parts.append("[꺼진 까닭] \(crash)")
    } else if let sight = try? look() {
      parts.append("[보이는 글자] \(sight.texts.joined(separator: " | "))")
    }
    if let story = try? await mac.story() {
      parts.append("[앱이 서버에 보낸 것] \(story)")
    }
    let picture = ".build/qa/\(name).png"
    if (try? save(XCUIScreen.main.screenshot(), to: picture)) != nil {
      parts.append("[화면] \(picture)")
    }
    return Problem(line: line, parts)
  }
}

extension CGRect {
  /// 이 안의 자리예요. 왼쪽 위가 `(0, 0)`이고 오른쪽 아래가 `(1, 1)`이에요.
  fileprivate func point(_ part: CGPoint) -> CGPoint {
    CGPoint(x: minX + width * part.x, y: minY + height * part.y)
  }
}

extension CGPoint {
  fileprivate func clamped(to rect: CGRect) -> CGPoint {
    CGPoint(x: min(max(x, rect.minX), rect.maxX), y: min(max(y, rect.minY), rect.maxY))
  }
}
