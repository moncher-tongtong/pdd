import AppKit
import Observation
import PDDApi
import UserNotifications

/// 새로 생긴 일을 Mac 알림으로 띄우고, 누르면 그 프로젝트의 창에서 열어요. 앱에 하나만 있어요.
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

  /// 어느 프로젝트에서 온 알림인지예요. 알림에 담아 두었다가 누르면 꺼내요.
  struct Announcement: Codable, Identifiable {
    let project: Project
    let notice: Notice

    var id: String {
      "\(project.rawValue) \(notice.id)"
    }
  }

  private struct Window {
    let project: Project
    let watch: NoticeWatch
  }

  private nonisolated static let key = "notices"

  /// 사용자가 켜 두었는지예요. 시스템이 막고 있으면 켜 두었어도 알리지 못해요.
  private(set) var isWanted: Bool {
    didSet { defaults.set(isWanted, forKey: Self.key) }
  }

  private(set) var permission: Permission = .unasked
  private var windows: [Window] = []
  /// 어느 창에서든 새로 생겼다고 한 번 전한 일이에요.
  @ObservationIgnored private var met: Set<Announcement.ID> = []

  /// 프로젝트의 창을 앞으로 가져오거나 새로 여는 방법이에요. 창이 하나라도 뜬 뒤에 알 수 있어요.
  @ObservationIgnored var raise: ((Project) -> Void)? {
    didSet {
      if let clicked {
        raise?(clicked.project)
      }
    }
  }

  /// 누른 알림의 프로젝트가 아직 열리지 않아서 기다리는 것이에요.
  @ObservationIgnored private var clicked: Announcement?
  @ObservationIgnored private let defaults: UserDefaults

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    isWanted = defaults.bool(forKey: Self.key)
  }

  var isOn: Bool {
    isWanted && permission == .allowed
  }

  /// 열린 프로젝트마다 내가 결정할 일을 더한 수예요. 같은 프로젝트를 두 창에서 열어도 한 번만 세요.
  var decisionCount: Int {
    Dictionary(
      windows.map { ($0.project, $0.watch.workspace.desk.queue.mineCount) },
      uniquingKeysWith: max,
    )
    .values
    .reduce(0, +)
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

  /// 알림을 켰으면 내가 결정할 일의 수를 Dock 아이콘에 보여 줘요.
  func followBadge() async {
    for await count in Observations({ self.isOn ? self.decisionCount : 0 }) {
      NSApp.dockTile.badgeLabel = count > 0 ? count.formatted() : nil
    }
  }

  /// 창이 떠 있는 동안 그 창에서 새로 생긴 일을 알려요.
  func follow(_ watch: NoticeWatch, in project: Project) async {
    let workspace = watch.workspace
    windows.append(Window(project: project, watch: watch))
    defer { windows.removeAll { $0.watch === watch } }
    if let clicked, clicked.project == project {
      self.clicked = nil
      workspace.open(clicked.notice)
    }
    await watch.follow { notice in
      let announcement = Announcement(project: project, notice: notice)
      if isNews(announcement), isOn {
        show(
          notice.label,
          body: notice.kind.value1.label,
          id: announcement.id,
          for: announcement,
        )
      }
    }
  }

  /// 같은 프로젝트를 여러 창에서 열어도 한 번만 알리고, 그 가운데 한 창에서라도 보고 있으면 알리지 않아요.
  func isNews(_ announcement: Announcement) -> Bool {
    met.insert(announcement.id).inserted && !windows.contains { window in
      window.project == announcement.project && window.watch.isShowing(announcement.notice)
    }
  }

  /// 알림을 눌렀을 때예요. 프로젝트가 열려 있지 않으면 열릴 때까지 기다렸다가 보여 줘요.
  func open(_ announcement: Announcement) {
    if let window = windows.last(where: { $0.project == announcement.project }) {
      window.watch.workspace.open(announcement.notice)
    } else {
      clicked = announcement
    }
    raise?(announcement.project)
  }

  private func show(
    _ title: String,
    body: String,
    id: String,
    for announcement: Announcement? = nil,
  ) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    if let announcement, let data = try? JSONEncoder().encode(announcement) {
      content.userInfo = [Self.key: data]
    }
    UNUserNotificationCenter.current()
      .add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
  }
}

/// 어느 스레드에서 부르는지 문서에 없어서 메인 액터에서 부른다고 믿지 않아요.
extension Notifier: UNUserNotificationCenterDelegate {
  /// 앱을 쓰고 있어도 보여 줘요. 이미 보고 있는 자리의 일은 `NoticeWatch`가 거르고 와요.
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
