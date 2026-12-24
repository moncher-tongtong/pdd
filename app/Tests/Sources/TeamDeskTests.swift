import PDDApi
import Testing
@testable import PDD

@MainActor
struct TeamDeskTests {
  private typealias SeatForm = Components.Schemas.SeatFormDto
  private typealias PolicyForm = Components.Schemas.PolicyFormDto

  private let fake: FakeServer = .init()
  private let team: Team = .init(
    roles: [.init(label: "기획", id: "planner"), .init(label: "디자인", id: "designer")],
    members: [.init(roles: ["planner"], name: "도윤", id: "doyun")],
    policies: [.init(
      label: "비즈니스",
      when: "돈이 걸리는 것",
      needs: [.init(role: "planner", count: 1), .init(role: "designer", count: 2)],
      id: "business",
    )],
    ideaQuorum: 2,
    me: "owner",
    short: [],
  )

  private func open() async throws -> (ProjectDesk, TeamDesk) {
    try fake.answer("getTeam", with: team)
    let project = ProjectDesk(fake)
    await project.team.refresh()
    return (project, TeamDesk(project))
  }

  @Test
  func `역할을 저장하는 사이에 다른 역할을 눌러도 둘 다 남아요`() async throws {
    let (_, desk) = try await open()
    let member = team.members[0]
    var assigned = team
    assigned.members[0].roles.append("designer")
    try fake.answer("putMember", with: assigned)
    let first = Task { await desk.edit(member) { $0.append("designer") } }
    let second = Task { await desk.edit(member) { $0.append("developer") } }
    await first.value
    await second.value
    let last = try fake.received("putMember", as: SeatForm.self).last
    #expect(last == SeatForm(roles: ["planner", "designer", "developer"]))
  }

  @Test
  func `서버가 받지 않으면 그 줄에만 까닭을 적고 팀은 그대로 둬요`() async throws {
    let (project, desk) = try await open()
    let reason = "결정을 맡고 있는 역할은 지울 수 없어요."
    try fake.refuse("deleteRole", status: 409, because: reason)
    await desk.remove(team.roles[0])
    #expect(desk.refusals == [.role("planner"): reason])
    #expect(project.team.value == team)
    var next = team
    next.roles.removeFirst()
    try fake.answer("deleteRole", with: next)
    await desk.remove(team.roles[0])
    #expect(desk.refusals.isEmpty)
    #expect(project.team.value == next)
  }

  @Test
  func `결정하는 사람이 0명이 된 역할은 그 결정에서 빠져요`() async throws {
    let (_, desk) = try await open()
    try fake.answer("putPolicy", with: team)
    await desk.edit(team.policies[0]) { $0.change("planner", by: -1) }
    let form = try fake.received("putPolicy", as: PolicyForm.self).last
    #expect(form?.needs == [.init(role: "designer", count: 2)])
  }

  @Test
  func `참여자 수를 잇달아 눌러도 누른 만큼 바뀌고, 1명보다 줄지 않아요`() async throws {
    let (_, desk) = try await open()
    var lowered = team
    lowered.ideaQuorum = 1
    try fake.answer("putIdeaQuorum", with: lowered)
    let presses = [-1.0, 1, -1].map { offset in
      Task { await desk.changeQuorum(2, by: offset) }
    }
    for press in presses {
      await press.value
    }
    let counts = try fake.received("putIdeaQuorum", as: Components.Schemas.QuorumFormDto.self)
      .map(\.count)
    #expect(counts == [1, 2, 1])
  }

  @Test
  func `더하는 동안 또 더하면 보내지 않아서 같은 사람이나 역할이 둘 생기지 않아요`() async throws {
    let (_, desk) = try await open()
    for operation in ["postMember", "postRole", "postPolicy"] {
      try fake.answer(operation, status: 201, with: team)
    }
    let adds: [(operation: String, add: @MainActor () async -> Bool)] = [
      ("postMember", { await desk.addMember(name: "하린") }),
      ("postRole", { await desk.addRole("개발") }),
      ("postPolicy", { await desk.add(.init(label: "개발", when: "구조를 바꾸는 것", needs: [])) }),
    ]
    for (operation, add) in adds {
      async let first = add()
      async let second = add()
      #expect(await [first, second].count(where: \.self) == 1)
      #expect(fake.receivedCount(of: operation) == 1)
      #expect(await add())
    }
  }
}
