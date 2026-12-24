import PDDApi
import Testing
@testable import PDD

@MainActor
struct MuteDeskTests {
  private let fake: FakeServer = .init()
  private let session: Session
  private let desk: MuteDesk

  init() async throws {
    session = Session(server: fake.server)
    desk = MuteDesk(FakeServer.project, of: session)
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    await session.directory.refresh()
  }

  @Test
  func `알림을 끄면 목록을 다시 받아서 껐다고 보여 줘요`() async throws {
    #expect(!desk.isMuted)
    try fake.answer("putMute", status: 204, with: "")
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(muted: true)]))
    await desk.set(true)
    #expect(desk.isMuted)
    let sent = try fake.received("putMute", as: Components.Schemas.MuteDto.self)
    #expect(sent.map(\.muted) == [true])
  }

  @Test
  func `서버가 받지 않으면 켜 둔 채로 까닭을 보여 줘요`() async throws {
    try fake.refuse("putMute", because: "계정이 있어야 해요.")
    await desk.set(true)
    #expect(!desk.isMuted)
    #expect(desk.errand.refusal == "계정이 있어야 해요.")
  }

  @Test
  func `줄에서 끄려다 거절되면 알리는 것을 가리는 시트를 닫아요`() async throws {
    let window = WindowDesk(fake, session: session, workspace: .fixture([.fixture()]))
    window.placeSheet = .places
    try fake.refuse("putMute", because: "계정이 있어야 해요.")
    await window.mute(FakeServer.project, true)
    #expect(window.placeSheet == nil)
    #expect(window.toaster.toast?.detail == "계정이 있어야 해요.")
  }
}
