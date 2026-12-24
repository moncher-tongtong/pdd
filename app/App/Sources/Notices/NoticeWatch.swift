import PDDApi

/// 창 하나에서 지금의 프로젝트를 지켜보다가, 창을 연 뒤에 새로 생긴 일을 전해요.
@MainActor
final class NoticeWatch {
  let window: WindowDesk
  /// 사람이 지금 이 창을 보고 있는지예요.
  var isFront = false

  private let server: Server
  /// 어디까지 받았는지예요. 아직 한 번도 받지 못했으면 없어요.
  private var cursor: Double?

  init(_ window: WindowDesk, on server: Server) {
    self.window = window
    self.server = server
  }

  func follow(_ tell: (Notice) -> Void) async {
    for await _ in window.project.live.changes(of: [.task, .chat, .prd]) {
      await receive().forEach(tell)
    }
  }

  /// 새로 생긴 일이에요. 받지 못했으면 다음에 받을 때 함께 와요.
  func receive() async -> [Notice] {
    guard let received = try? await server.notices(of: window.current, after: cursor) else {
      return []
    }
    cursor = received.cursor
    return received.notices
  }

  /// 사람이 이 창에서 그 일을 지금 보고 있는지예요.
  func isShowing(_ notice: Notice) -> Bool {
    isFront && window.shows(notice)
  }
}
