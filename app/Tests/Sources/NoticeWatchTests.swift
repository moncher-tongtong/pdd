import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct NoticeWatchTests {
  private let fake: FakeServer = .init()

  @Test
  func `처음에는 어디까지 받았는지만 묻고, 그 뒤로는 새로 생긴 일만 받아요`() async throws {
    let watch = NoticeWatch(client: fake.server.client)
    try fake.answer("getNotices", with: Components.Schemas.OverviewNoticesDto(
      cursor: 7.5,
      notices: [],
      workspaces: [.init(id: "a", waiting: 2), .init(id: "b", waiting: 1)],
    ))
    #expect(await watch.receive().isEmpty)
    #expect(fake.query(of: "getNotices") == nil)
    #expect(watch.waiting(in: "b") == 1)
    #expect(watch.waiting(in: "other") == 0)
    let new = Notice.fixture()
    try fake.answer(notices: [new], at: 8)
    #expect(await watch.receive() == [new])
    #expect(fake.query(of: "getNotices") == "after=7.5")
  }

  @Test
  func `받지 못했으면 다음에 앞서 받은 데서부터 다시 받아요`() async throws {
    let watch = NoticeWatch(client: fake.server.client)
    try fake.answer(notices: [], at: 1, waiting: 2)
    _ = await watch.receive()
    try fake.refuse("getNotices", status: 500, because: "잠깐 멈췄어요.")
    #expect(await watch.receive().isEmpty)
    #expect(watch.waiting(in: "a") == 2)
    try fake.answer(notices: [.fixture()], at: 2)
    #expect(await watch.receive().count == 1)
    #expect(fake.query(of: "getNotices") == "after=1.0")
  }
}
