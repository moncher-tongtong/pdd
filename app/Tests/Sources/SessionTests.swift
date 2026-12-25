import Foundation
import Observation
import PDDServerApi
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct SessionTests {
  private let fake: FakeServer = .init()
  private let session: Session

  init() {
    session = Session(server: fake.server)
  }

  private func wait(until isReady: @escaping @MainActor @Sendable () -> Bool) async {
    for await isReady in Observations(isReady) where isReady {
      break
    }
  }

  @Test
  func `프로젝트를 보는 동안 로그인이 풀리면 누가 쓰는지 다시 물어요`() async throws {
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    await session.enter()
    #expect(session.me?.id == "minji")
    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    try fake.refuse("getIdeas", status: 401, because: "로그인해야 해요.")
    await ProjectDesk(FakeServer.project, of: session, toaster: Toaster()).ideas.refresh()
    await wait { session.me == nil }
  }

  @Test
  func `서버가 꺼져 있으면 까닭을 알리고, 다시 뜨면 이어서 들어가요`() async throws {
    fake.fail("getSession", with: URLError(.cannotConnectToHost))
    async let _: Void = session.enter()
    await wait { session.problem != nil }
    #expect(session.problem == "서버가 꺼져 있어요.")
    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    await wait { session.visit != nil }
    #expect(session.problem == nil)
  }

  @Test
  func `답을 기다리다 화면을 떠나면 다음 화면에 까닭을 남기지 않아요`() async {
    fake.whileAnswering("getSession") { try? await Task.sleep(for: .seconds(60)) }
    let entering = Task { await session.enter() }
    while fake.receivedCount(of: "getSession") == 0 {
      await Task.yield()
    }
    entering.cancel()
    await entering.value
    #expect(session.problem == nil)
  }

  @Test
  func `틀린 칸이 여러 개면 까닭을 모두 보여 줘요`() async throws {
    try fake.refuse("postSession", because: ["$.code: 꼭 적어야 해요", "$.verifier: 꼭 적어야 해요"])
    await session.signIn()
    #expect(session.errand.refusal == "$.code: 꼭 적어야 해요\n$.verifier: 꼭 적어야 해요")
    #expect(session.visit == nil)
  }

  @Test
  func `창을 여럿 띄워도 서버와 한 번만 잇고, 마지막 창을 닫으면 그만 이었다가 다시 열면 이어요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([]))
    let first = Task { await session.follow() }
    await wait { session.directory.value != nil }
    let second = Task { await session.follow() }
    first.cancel()
    await first.value
    let shop = Directory.fixture([.fixture()])
    try fake.answer("getDirectory", with: shop)
    fake.tellDirectory()
    await wait { session.directory.value == shop }
    #expect(fake.receivedCount(of: "getLive") == 1)
    second.cancel()
    await second.value
    async let _: Void = session.follow()
    while fake.receivedCount(of: "getLive") == 1 {
      await Task.yield()
    }
    await wait { session.live.status == .connected }
  }

  @Test
  func `초대 코드를 넣으면 들어간 프로젝트를 알려 주고, 쓸 수 없는 코드면 까닭을 보여 줘요`() async throws {
    try fake.refuse("postAcceptance", status: 403, because: "쓸 수 없는 초대 코드예요. 새 초대 코드를 받아 주세요.")
    #expect(await session.accept("old") == nil)
    #expect(session.errand.refusal == "쓸 수 없는 초대 코드예요. 새 초대 코드를 받아 주세요.")
    try fake.answer("postAcceptance", with: Session.Acceptance(project: "shop"))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    #expect(await session.accept("new")?.project == "shop")
    #expect(session.directory.value?.project("shop")?.name == "Shop")
    let codes = try fake.received("postAcceptance", as: Components.Schemas.CodeFormDto.self)
    #expect(codes.map(\.code) == ["old", "new"])
  }

  @Test
  func `로그아웃하면 알림을 어디까지 받았는지 잊고, 다음에 들어온 사람은 처음부터 이어 받아요`() async throws {
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    await session.signIn()
    try fake.answer(notices: [], at: 1, waiting: 2)
    _ = await session.notices.receive()
    #expect(session.notices.waiting(in: "a") == 2)
    try fake.answer("deleteSession", status: 204, with: "")
    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    await session.signOut()
    #expect(session.notices.waiting(in: "a") == 0)
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("harin"))
    await session.signIn()
    _ = await session.notices.receive()
    #expect(fake.query(of: "getNotices") == nil)
  }

  @Test
  func `잇는 동안 로그아웃하면 그만 잇고, 다시 들어오면 이어요`() async throws {
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    await session.enter()
    async let _: Void = session.follow()
    await wait { session.live.status == .connected }
    try fake.answer("deleteSession", status: 204, with: "")
    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    await session.signOut()
    await wait { session.live.status == .connecting }
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    await session.signIn()
    await wait { session.live.status == .connected }
    #expect(fake.receivedCount(of: "getLive") == 2)
  }

  @Test
  func `로그인이 풀렸다가 같은 사람이 돌아오면 목록을 그대로 두고, 다른 사람이면 새로 받아요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    await session.directory.refresh()
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    await session.signIn()
    try fake.answer("deleteSession", status: 204, with: "")
    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    await session.signOut()
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    await session.signIn()
    #expect(session.directory.value != nil)
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("harin"))
    await session.signIn()
    #expect(session.directory.value == nil)
  }
}
