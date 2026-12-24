import PDDApi
import Testing
@testable import PDD

@MainActor
struct ComposerTests {
  private let fake: FakeServer = .init()
  private let place: MapPlace = .init(
    kind: .init(value1: .feature),
    id: "hello",
    label: "환영 › 인사하기",
  )

  @Test
  func `적던 글이 있으면 붙인 자리까지 이어 쓰고, 없으면 앞서 고른 자리를 버려요`() {
    let composer = ProjectDesk(fake).composer
    composer.open(at: place)
    composer.open(at: nil)
    #expect(composer.draft.place == nil)
    composer.open(at: place)
    composer.draft.body = "떠오른 것"
    composer.open(at: nil)
    #expect(composer.draft.place == place)
  }

  @Test
  func `올린 아이디어는 목록에 바로 보이고, 그때까지는 적던 글이 남아요`() async throws {
    let toaster = Toaster()
    let project = ProjectDesk(fake, toaster: toaster)
    let composer = project.composer
    let draft = Draft(label: "기록", body: "나중에 보고 싶어요.", figma: "figma", place: place)
    composer.draft = draft
    try fake.refuse("postIdea", because: ["Figma 주소는 https://www.figma.com/ 으로 시작해야 해요."])
    #expect(await !composer.propose())
    #expect(composer.draft == draft)
    try fake.answer("postIdea", status: 201, with: Idea.fixture(id: "new"))
    try fake.answer("getIdeas", with: [IdeaGroup.fixture([.fixture(id: "new")])])
    fake.whileAnswering("getIdeas") { #expect(await composer.draft == draft) }
    #expect(await composer.propose())
    #expect(composer.draft == Draft())
    #expect(project.ideas.value?.first?.ideas.map(\.id) == ["new"])
    #expect(toaster.toast?.spot == Spot(page: .ideas, item: "new"))
    let sent = try fake.received("postIdea", as: Components.Schemas.IdeaProposalDto.self).last
    #expect(sent?.place?.value1 == .init(kind: .init(value1: .feature), id: "hello"))
  }

  @Test
  func `작업을 시작하면 바로 열 수 있게 목록에 요청이 있어요`() async throws {
    let project = ProjectDesk(fake)
    project.composer.draft = Draft(label: "인사 버튼 색 고치기", body: "잘 안 보여요.")
    let work = Components.Schemas.DirectWorkDto(
      id: "new",
      label: "인사 버튼 색 고치기",
      stage: .init(value1: .drafting),
      mine: true,
      joined: true,
      participants: ["민지"],
    )
    try fake.answer("postDirectWork", status: 201, with: work)
    try fake.answer("getStatuses", with: [RequestGroup.fixture([.fixture(id: "new")])])
    #expect(await project.composer.start() == "new")
    #expect(project.request("new") != nil)
    #expect(project.composer.draft == Draft())
  }
}
