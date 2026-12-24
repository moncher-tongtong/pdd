import Observation
import PDDServerApi
import UserNotifications

/// 붙어 본 서버에 새로 생긴 일을 시스템 알림으로 띄우고, 누르면 맞는 창에서 열어요. 앱에 하나만 있어요.
@MainActor
@Observable
final class Notifier: NSObject {
  enum Permission {
    /// 시스템에 묻지 않았어요.
    case unasked
    /// 시스템이 띄운 물음에 사용자가 답하기를 기다려요.
    case asking
    case allowed
    case blocked
  }

  /// 어느 서버에서 온 알림인지예요. 알림에 담아 두었다가 누르면 꺼내요.
  struct Announcement: Codable {
    let server: ServerID
    let notice: Notice

    /// 창이 없을 때 새로 여는 자리예요.
    var place: WindowPlace {
      WindowPlace(server: server, project: notice.project.id)
    }
  }

  @MainActor
  private struct Window {
    let server: ServerID
    let desk: WindowDesk
    /// 사람이 지금 이 창을 보고 있는지예요.
    let isFront: Bool

    var place: WindowPlace {
      WindowPlace(server: server, project: desk.current)
    }

    /// 누른 알림에 이 창이 답할지예요. 더 볼 수 없는 프로젝트의 것이면 새 창에서도 열 수 없어서, 같은 서버의 창에서 알려요.
    func answers(_ announcement: Announcement) -> Bool {
      let project = announcement.notice.project.id
      return desk.holds(project)
        || server == announcement.server && desk.session.directory.value?.project(project) == nil
    }
  }

  private nonisolated static let key = "notices"

  /// 사용자가 켜 두었는지예요. 시스템이 막고 있으면 켜 두었어도 알리지 못해요.
  private(set) var isWanted: Bool {
    didSet { defaults.set(isWanted, forKey: Self.key) }
  }

  private(set) var permission: Permission
  /// 창이 없어도 이어 두고 새로 생긴 일을 받는 서버예요.
  private var sessions: [ServerID: Session] = [:]
  private var windows: [Window] = []
  /// 떠 있는 창마다 보는 자리예요. 목록을 아직 받지 못해서 `windows`에 없는 창도 있어요.
  var places: [UUID: WindowPlace] = [:]
  /// 프로젝트의 창을 앞으로 가져오거나 새로 여는 방법이에요. 창이 하나라도 뜬 뒤에 알 수 있어요.
  var raise: ((WindowPlace) -> Void)?
  /// 누른 알림을 열 창이 아직 뜨지 않아서 기다리는 것이에요.
  private var clicked: Announcement?
  /// 그 알림을 받을 창이 없는 것을 알 때까지 기다려요.
  @ObservationIgnored private var raising: Task<Void, Never>?
  /// 이미 띄운 알림이에요. 한 서버에 두 주소로 붙으면 같은 일이 두 번 와요.
  @ObservationIgnored private var announced: Set<String> = []
  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private let post: @MainActor (UNNotificationRequest) -> Void

  init(
    defaults: UserDefaults = .standard,
    permission: Permission = .unasked,
    post: @escaping @MainActor (UNNotificationRequest) -> Void = {
      UNUserNotificationCenter.current().add($0)
    },
  ) {
    self.defaults = defaults
    self.permission = permission
    self.post = post
    isWanted = defaults.bool(forKey: Self.key)
  }

  var isOn: Bool {
    isWanted && permission == .allowed
  }

  /// 붙어 있는 서버마다 내가 결정할 차례인 것을 더한 수예요. 한 서버에 두 주소로 붙으면 같은 워크스페이스가 두 번 와서, 나중에 받은 것만 세요.
  var decisionCount: Int {
    let received = sessions.values.compactMap(\.notices.latest).sorted { $0.cursor < $1.cursor }
    let counts = received.flatMap(\.workspaces).map { ($0.id, $0.waiting) }
    return Int(Dictionary(counts, uniquingKeysWith: { $1 }).values.reduce(0, +))
  }

  /// 누른 알림을 받을 창이 없는지예요. 그 서버의 창이 떠 있으면 목록이 와야 알아요.
  private var lacksWindow: Bool {
    guard let clicked, raise != nil else { return false }
    let seen = places.values.filter { $0.server == clicked.server }
    guard let directory = sessions[clicked.server]?.directory.value else { return seen.isEmpty }
    let projects = directory.workspace(of: clicked.notice.project.id)?.projects
      ?? directory.workspaces.flatMap(\.projects)
    return !projects.contains { project in seen.contains { $0.project == project.id } }
  }

  func turnOn() async {
    isWanted = true
    permission = .asking
    let isAllowed = try? await UNUserNotificationCenter.current()
      .requestAuthorization(options: [.alert, .sound, .badge])
    permission = isAllowed == true ? .allowed : .blocked
    if isOn {
      show("알림을 켰어요", body: "AI가 답하거나 결정할 일이 올라오면 이렇게 알려요.", id: Self.key)
    }
  }

  func turnOff() {
    isWanted = false
  }

  /// 시스템 설정에서 바꾸고 돌아왔을 수 있어서 앱이 앞으로 나올 때마다 다시 봐요.
  func checkPermission() async {
    guard isWanted, permission != .asking else { return }
    permission =
      switch await UNUserNotificationCenter.current().notificationSettings().authorizationStatus {
      case .authorized: .allowed
      case .denied: .blocked
      default: .unasked
      }
  }

  /// 알림을 켰으면 내가 결정할 일의 수를 앱 아이콘에 보여 줘요.
  func followBadge() async {
    for await count in Observations({ self.isOn ? self.decisionCount : 0 }) {
      await AppIcon.badge(count)
    }
  }

  /// 앱이 켜져 있는 동안 아는 서버와 창이 떠 있는 서버마다 붙어서 새로 생긴 일을 알려요. 서버가 늘거나 줄면 따라가요.
  func follow(_ servers: @escaping @MainActor @Sendable () -> [ServerID: Session]) async {
    var following = [ServerID: Task<Void, Never>]()
    defer { for value in following.values {
      value.cancel()
    } }
    let known = Observations { @MainActor [self] in
      windows.reduce(into: servers()) { known, window in
        known[window.server] = known[window.server] ?? window.desk.session
      }
    }
    for await known in known {
      for (server, session) in sessions where known[server] !== session {
        following[server]?.cancel()
        sessions[server] = nil
      }
      for (server, session) in known where sessions[server] == nil {
        sessions[server] = session
        following[server] = Task { await follow(session, on: server) }
      }
    }
  }

  /// 창이 뜨거나, 앞으로 나오거나 뒤로 갈 때 불러요. 이 창이 답할 알림을 먼저 눌러 두었으면 열어요. 그 프로젝트를 보는 창이 따로 뜨고 있으면 그 창에 맡겨요.
  func take(_ desk: WindowDesk, on server: ServerID, isFront: Bool) {
    forget(desk)
    let window = Window(server: server, desk: desk, isFront: isFront)
    windows.append(window)
    guard let clicked, window.answers(clicked) else { return }
    if desk.current == clicked.place.project || !places.values.contains(clicked.place) {
      self.clicked = nil
      desk.open(clicked.notice)
    }
  }

  func forget(_ desk: WindowDesk) {
    windows.removeAll { $0.desk === desk }
  }

  /// 앞에 있는 창에서 그 일을 지금 보고 있는지예요.
  func isShown(_ notice: Notice) -> Bool {
    windows.contains { $0.isFront && $0.desk.shows(notice) }
  }

  /// 이 워크스페이스를 보고 있는 창의 자리예요.
  func place(in workspace: String) -> WindowPlace? {
    windows.last { $0.desk.workspace.id == workspace }?.place
  }

  /// 알림을 눌렀을 때예요. 그 프로젝트를 보고 있는 창이나 같은 워크스페이스의 창에서 열고, 없으면 새로 뜨는 창에서 열어요.
  func open(_ announcement: Announcement) {
    let notice = announcement.notice
    let answering = windows.filter { $0.answers(announcement) }
    let window = answering.last { $0.desk.current == notice.project.id } ?? answering.last
    if let window {
      // 열고 나면 창의 자리가 바뀌어서, 아직 보고 있는 자리로 먼저 불러요.
      raise?(window.place)
      window.desk.open(notice)
    } else {
      clicked = announcement
      raising?.cancel()
      raising = Task { await raiseClicked() }
    }
  }

  /// 누른 알림을 받을 창이 없으면 새로 띄워요. 앱을 켠 알림이면 되살아난 창이 받을 수 있어서, 없는 것을 알 때까지 기다려요.
  private func raiseClicked() async {
    let lacksWindow = Observations.untilFinished { @MainActor [self] in
      clicked == nil ? .finish : .next(lacksWindow)
    }
    for await lacksWindow in lacksWindow where lacksWindow {
      if let clicked {
        raise?(clicked.place)
      }
      return
    }
  }

  /// 로그인이 풀리면 멈췄다가, 들어오면 이어요.
  private func follow(_ session: Session, on server: ServerID) async {
    await session.enter()
    async let connection: Void = session.follow()
    for await _ in session.live.changes(of: NoticeWatch.topics) {
      let watch = session.notices
      let notices = await watch.receive()
      // 받는 동안 다른 사람이 들어왔으면 앞사람의 것이에요.
      guard watch === session.notices, isOn else { continue }
      for notice in notices where !isShown(notice) && announced.insert(notice.id).inserted {
        let announcement = Announcement(server: server, notice: notice)
        show(
          notice.title,
          subtitle: notice.subtitle ?? "",
          body: notice.body,
          id: notice.id,
          for: announcement,
        )
      }
    }
    await connection
  }

  private func show(
    _ title: String,
    subtitle: String = "",
    body: String,
    id: String,
    for announcement: Announcement? = nil,
  ) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.subtitle = subtitle
    content.body = body
    content.sound = .default
    if let announcement, let data = try? JSONEncoder().encode(announcement) {
      content.userInfo = [Self.key: data]
    }
    post(UNNotificationRequest(identifier: id, content: content, trigger: nil))
  }
}

/// 어느 스레드에서 부르는지 문서에 없어서 메인 액터에서 부른다고 믿지 않아요.
extension Notifier: UNUserNotificationCenterDelegate {
  /// 앱을 쓰고 있어도 보여 줘요. 이미 보고 있는 자리의 일은 거르고 와요.
  nonisolated func userNotificationCenter(
    _: UNUserNotificationCenter,
    willPresent _: UNNotification,
    withCompletionHandler present: @escaping (UNNotificationPresentationOptions) -> Void,
  ) {
    present([.banner, .list, .sound])
  }

  nonisolated func userNotificationCenter(
    _: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler finish: @escaping () -> Void,
  ) {
    let data = response.notification.request.content.userInfo[Self.key] as? Data
    if let data, let announcement = try? JSONDecoder().decode(Announcement.self, from: data) {
      Task { @MainActor in open(announcement) }
    }
    finish()
  }
}
