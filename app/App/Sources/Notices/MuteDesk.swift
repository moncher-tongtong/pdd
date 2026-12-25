import Observation
import PDDApi

/// 프로젝트 하나에서 온 알림을 끄고 켜요. 껐는지는 프로젝트의 목록에 함께 와요.
@MainActor
@Observable
final class MuteDesk {
  static let title = "이 프로젝트 알림 끄기"
  static let guide = "알림만 꺼져요. 이 프로젝트에서 결정할 일은 계속 개수에 포함돼요."

  let errand: Errand<Bool> = .init()
  @ObservationIgnored private let project: String
  @ObservationIgnored private let session: Session

  init(_ project: String, of session: Session) {
    self.project = project
    self.session = session
  }

  /// 바꾸고 있으면 바꿀 것을 미리 보여 줘요.
  var isMuted: Bool {
    errand.running ?? session.directory.value?.isMuted(project) ?? false
  }

  func set(_ isMuted: Bool) async {
    await errand.run(isMuted) {
      let client = session.server.client(of: project)
      _ = try await client.putMute(body: .json(.init(muted: isMuted))).noContent
      await session.directory.refresh()
    }
  }
}
