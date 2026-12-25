import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct OrganizationDeskTests {
  private let fake: FakeServer = .init()
  private let desk: OrganizationDesk
  private let harin: OrganizationPerson

  init() async throws {
    harin = try #require(Organization.crowded.people.last)
    desk = OrganizationDesk("maker", of: Session(server: fake.server))
    try fake.answer("getOrganization", with: Organization.crowded)
    await desk.organization.refresh()
  }

  @Test
  func `내보내면 서버가 돌려준 조직으로 바뀌고, 받지 않으면 까닭을 그 사람의 줄에 남겨요`() async throws {
    try fake.refuse("deleteOrganizationPerson", status: 404, because: "이미 내보냈어요.")
    await desk.remove(harin)
    #expect(desk.organization.value == .crowded)
    #expect(desk.errands.refusals == [.person("b"): "이미 내보냈어요."])
    let left = Organization.fixture([])
    try fake.answer("deleteOrganizationPerson", with: left)
    await desk.remove(harin)
    #expect(desk.organization.value == left)
    #expect(desk.errands.refusals.isEmpty)
  }

  @Test
  func `관리자로 올리면 서버가 돌려준 조직으로 바뀌고, 받지 않으면 까닭을 그 사람의 줄에 남겨요`() async throws {
    let last = "조직을 관리할 수 있는 사람이 한 명뿐이라 바꿀 수 없어요. 다른 관리자가 로그인한 뒤에 바꿔 주세요."
    try fake.refuse("putOrganizationPerson", status: 409, because: last)
    await desk.regrade(harin, manages: true)
    #expect(desk.organization.value == .crowded)
    #expect(desk.errands.refusals == [.person("b"): last])
    var raised = Organization.crowded
    raised.people[2].manages = true
    try fake.answer("putOrganizationPerson", with: raised)
    await desk.regrade(harin, manages: true)
    #expect(desk.organization.value == raised)
    let forms = try fake.received(
      "putOrganizationPerson",
      as: Components.Schemas.GradeFormDto.self,
    )
    #expect(forms.map(\.manages) == [true, true])
  }

  @Test
  func `맡지 않은 역할은 맡기고, 맡은 역할은 내려놓게 해요. 받지 않으면 까닭을 그 사람의 줄에 남겨요`() async throws {
    let cfo = Organization.crowded.roles[2]
    var appointed = Organization.crowded
    appointed.people[2].roles = ["cfo"]
    try fake.answer("putOrganizationChief", with: appointed)
    await desk.toggle(cfo, of: harin)
    #expect(desk.organization.value == appointed)
    let last = "CFO 역할을 맡은 사람이 없게 돼요. 먼저 다른 사람에게 맡겨 주세요."
    try fake.refuse("deleteOrganizationChief", status: 409, because: last)
    await desk.toggle(cfo, of: appointed.people[2])
    #expect(desk.organization.value == appointed)
    #expect(desk.errands.refusals == [.person("b"): last])
  }

  @Test
  func `초대하면 그 사람에게 보낼 코드를 보여 줘요`() async throws {
    let invite = Components.Schemas.InviteDto(code: "code", expiresAt: 0)
    try fake.answer("postOrganizationInvite", status: 201, with: invite)
    await desk.invite(harin)
    #expect(desk.invitation == .init(code: "code", expiresAt: 0, name: harin.name))
  }
}
