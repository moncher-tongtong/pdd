import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct WorkspaceDeskTests {
  private let fake: FakeServer = .init()
  private let session: Session
  private let desk: WorkspaceDesk
  private let harin: WorkspacePerson = .init(
    id: "harin",
    name: "하린",
    opened: false,
    rank: .init(value1: .member),
    projects: [],
  )

  init() {
    session = Session(server: fake.server)
    desk = WorkspaceDesk("a", of: session)
  }

  @Test
  func `새 사람을 더하면 바로 초대 코드가 떠요`() async throws {
    let grown = Workspace.fixture(people: [harin])
    let added = Components.Schemas.NewPersonDto(id: "harin", workspace: grown)
    try fake.answer("postPerson", status: 201, with: added)
    try fake.answer("getWorkspace", with: grown)
    let invite = Components.Schemas.InviteDto(code: "code", expiresAt: 0)
    try fake.answer("postPersonInvite", status: 201, with: invite)
    desk.sheet = .adding
    await desk.addPerson(named: "하린")
    #expect(desk.workspace.value == grown)
    #expect(desk.sheet == .invited(.init(code: "code", expiresAt: 0, name: "하린", isReset: false)))
  }

  @Test
  func `서버가 받지 않은 까닭은 그 사람의 줄에만 보여 줘요`() async throws {
    let reason = "내 자리는 다른 관리자가 바꿔요."
    let workspace = Workspace.fixture(people: [harin])
    try fake.answer("getWorkspace", with: workspace)
    await desk.workspace.refresh()
    try fake.refuse("putPerson", status: 409, because: reason)
    await desk.regrade(harin, manages: true)
    #expect(desk.errands.refusals == [.person("harin"): reason])
    #expect(desk.workspace.value == workspace)
  }

  @Test
  func `되살린 프로젝트에 내가 들어가 있을 때만 열게 해요`() async throws {
    try fake.answer("postRestore", status: 201, with: Components.Schemas.ProjectDto.fixture())
    for (directory, opens) in [(Directory.fixture([.fixture()]), true), (.fixture([]), false)] {
      try fake.answer("getDirectory", with: directory)
      #expect(await desk.restore(.init(name: "Shop", id: "shop")) == opens)
    }
    try fake.refuse("postRestore", status: 403, because: "관리자만 프로젝트를 바꿀 수 있어요.")
    #expect(await !desk.restore(.init(name: "Shop", id: "shop")))
    #expect(desk.errands.refusals == [.project("shop"): "관리자만 프로젝트를 바꿀 수 있어요."])
  }
}
