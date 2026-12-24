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

  private func answer(
    _ state: Components.Schemas.SessionState,
    to operation: String,
    status: Int = 200,
    member: String? = nil,
  ) throws {
    let visit = Session.Visit(
      state: .init(value1: state),
      server: "민지의 Mac",
      member: member,
      name: "민지",
    )
    try fake.answer(operation, status: status, with: visit)
  }

  private func wait(until isReady: @escaping @MainActor @Sendable () -> Bool) async {
    for await isReady in Observations(isReady) where isReady {
      break
    }
  }

  @Test
  func `프로젝트를 보는 동안 로그인이 풀리면 누가 쓰는지 다시 물어요`() async throws {
    try answer(.signedIn, to: "getSession")
    await session.enter()
    #expect(session.visit?.state.value1 == .signedIn)
    try answer(.signedOut, to: "getSession")
    try fake.refuse("getIdeas", status: 401, because: "로그인해야 해요.")
    await ProjectDesk(FakeServer.project, of: session, toaster: Toaster()).ideas.refresh()
    await wait { session.visit?.state.value1 == .signedOut }
  }

  @Test
  func `서버가 꺼져 있으면 까닭을 알리고, 다시 뜨면 이어서 들어가요`() async throws {
    fake.fail("getSession", with: URLError(.cannotConnectToHost))
    async let _: Void = session.enter()
    await wait { session.problem != nil }
    #expect(session.problem == "서버가 꺼져 있거나, 이 기기에 열려 있지 않아요.")
    try answer(.signedOut, to: "getSession")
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
    try fake.refuse("postAccount", because: ["$.name: 꼭 적어야 해요", "$.email: 꼭 적어야 해요"])
    await session.join(.init(email: "", password: "", name: ""))
    #expect(session.errand.refusal == "$.name: 꼭 적어야 해요\n$.email: 꼭 적어야 해요")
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
    try fake.refuse("postAcceptance", status: 403, because: "쓸 수 없는 초대 코드예요. 새로 받아요.")
    #expect(await session.accept("old") == nil)
    #expect(session.errand.refusal == "쓸 수 없는 초대 코드예요. 새로 받아요.")
    try fake.answer("postAcceptance", with: Session.Acceptance(project: "shop"))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    #expect(await session.accept("new")?.project == "shop")
    #expect(session.directory.value?.project("shop")?.name == "Shop")
    let codes = try fake.received("postAcceptance", as: Components.Schemas.CodeFormDto.self)
    #expect(codes.map(\.code) == ["old", "new"])
  }

  @Test
  func `로그아웃하면 알림을 어디까지 받았는지 잊고, 다음에 들어온 사람은 처음부터 이어 받아요`() async throws {
    try answer(.signedIn, to: "postSession", status: 201, member: "minji")
    await session.signIn(email: "", password: "")
    try fake.answer(notices: [], at: 1, waiting: 2)
    _ = await session.notices.receive()
    #expect(session.notices.waiting(in: "a") == 2)
    try fake.answer("deleteSession", status: 204, with: "")
    try answer(.signedOut, to: "getSession")
    await session.signOut()
    #expect(session.notices.waiting(in: "a") == 0)
    try answer(.signedIn, to: "postSession", status: 201, member: "harin")
    await session.signIn(email: "", password: "")
    _ = await session.notices.receive()
    #expect(fake.query(of: "getNotices") == nil)
  }

  @Test
  func `잇는 동안 로그아웃하면 그만 잇고, 다시 들어오면 이어요`() async throws {
    try answer(.signedIn, to: "getSession", member: "minji")
    await session.enter()
    async let _: Void = session.follow()
    await wait { session.live.status == .connected }
    try fake.answer("deleteSession", status: 204, with: "")
    try answer(.signedOut, to: "getSession")
    await session.signOut()
    await wait { session.live.status == .connecting }
    try answer(.signedIn, to: "postSession", status: 201, member: "minji")
    await session.signIn(email: "", password: "")
    await wait { session.live.status == .connected }
    #expect(fake.receivedCount(of: "getLive") == 2)
  }

  @Test
  func `로그인이 풀렸다가 같은 사람이 돌아오면 목록을 그대로 두고, 다른 사람이면 새로 받아요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    await session.directory.refresh()
    try answer(.signedIn, to: "postAccount", status: 201, member: "minji")
    await session.join(.init(email: "", password: "", name: "민지"))
    try fake.answer("deleteSession", status: 204, with: "")
    try answer(.signedOut, to: "getSession")
    await session.signOut()
    try answer(.signedIn, to: "postSession", status: 201, member: "minji")
    await session.signIn(email: "", password: "")
    #expect(session.directory.value != nil)
    try answer(.signedIn, to: "postSession", status: 201, member: "harin")
    await session.signIn(email: "", password: "")
    #expect(session.directory.value == nil)
  }
}
