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
  func `계정이 있는 사람에게는 비밀번호를 다시 정할 코드를 만들어요`() async throws {
    let invite = Components.Schemas.InviteDto(code: "code", expiresAt: 0)
    try fake.answer("postOrganizationInvite", status: 201, with: invite)
    await desk.invite(harin)
    #expect(desk.invitation == .init(code: "code", expiresAt: 0, name: harin.name, isReset: true))
  }
}
