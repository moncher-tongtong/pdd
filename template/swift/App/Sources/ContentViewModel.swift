import Core
import Hello
import Observation

/// 첫 화면에 놓인 기능을 이어요. 원격 플래그를 보고 인사하기를 보여 줄지 정해요.
@MainActor
@Observable
final class ContentViewModel {
  let hello: HelloButtonModel
  @ObservationIgnored private let flags: any RemoteFlags

  init(hello: HelloButtonModel, flags: any RemoteFlags) {
    self.hello = hello
    self.flags = flags
  }

  var showsHello: Bool {
    flags.isOn(Flag.hello)
  }

  func refreshFlags() async {
    await flags.refresh()
  }
}
