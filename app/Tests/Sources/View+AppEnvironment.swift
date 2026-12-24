import SwiftUI
@testable import PDD

extension View {
  /// 앱이 창마다 넣어 주는 것이에요. 러너를 따로 주지 않으면 켜도 바로 꺼져서, 테스트를 돌리는 사람의 셸을 켜지 않아요.
  func appEnvironment(
    _ defaults: UserDefaults,
    session: Session,
    notifier: Notifier? = nil,
    runner: Runner? = nil,
  ) -> some View {
    environment(session)
      .environment(LastPlace(defaults: defaults))
      .environment(notifier ?? Notifier(session: session, defaults: defaults))
      .environment(runner ?? Runner(
        session: session,
        folders: RunnerFolders(defaults: defaults),
        name: "작업실 Mac",
        program: [],
        shell: ["/usr/bin/false"],
      ))
  }
}
