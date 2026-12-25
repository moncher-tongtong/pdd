import PDDApi
import Testing
@testable import PDD

@MainActor
struct TeamDeskTests {
  private typealias PolicyForm = Components.Schemas.PolicyFormDto

  private let fake: FakeServer = .init()
  private let team: Team = .init(
    roles: [
      .init(label: "기획", id: "planner", holders: ["도윤"], byOrganization: false),
      .init(label: "디자인", id: "designer", holders: [], byOrganization: false),
    ],
    members: [.init(id: "doyun", name: "도윤", roles: ["planner"], manages: false)],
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

  private let doyun: TeamPerson = .init(
    id: "doyun",
    name: "도윤",
    roles: ["planner"],
    manages: false,
    opened: false,
    guest: false,
  )

  private func open() async throws -> (ProjectDesk, TeamDesk) {
    try fake.answer("getTeam", with: team)
    let project = ProjectDesk(fake)
    await project.team.refresh()
    return (project, TeamDesk(project))
  }

  private func people(_ people: [TeamPerson], candidates: [Candidate] = []) -> TeamPeople {
    .init(people: people, candidates: candidates, newcomer: .init(value1: .member))
  }

  @Test
  func `역할을 저장하는 사이에 관리자로 올려도 둘 다 남아요`() async throws {
    let (_, desk) = try await open()
    var assigned = team
    assigned.members[0].roles.append("designer")
    try fake.answer("putMember", with: assigned)
    let first = Task { await desk.edit(doyun) { $0.toggle("designer") } }
    let second = Task { await desk.edit(doyun) { $0.manages = true } }
    await first.value
    await second.value
    let last = try fake.received("putMember", as: Seat.self).last
    #expect(last == Seat(roles: ["planner", "designer"], manages: true))
  }

  @Test
  func `서버가 받지 않으면 그 줄에만 까닭을 적고 팀은 그대로 둬요`() async throws {
    let (project, desk) = try await open()
    let reason = "결정을 맡고 있는 역할은 지울 수 없어요."
    try fake.refuse("deleteRole", status: 409, because: reason)
    await desk.remove(team.roles[0])
    #expect(desk.errands.refusals == [.role("planner"): reason])
    #expect(project.team.value == team)
    var next = team
    next.roles.removeFirst()
    try fake.answer("deleteRole", with: next)
    await desk.remove(team.roles[0])
    #expect(desk.errands.refusals.isEmpty)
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
  func `더하는 동안 또 더하면 보내지 않아서 같은 역할이나 결정이 둘 생기지 않아요`() async throws {
    let (_, desk) = try await open()
    for operation in ["postRole", "postPolicy"] {
      try fake.answer(operation, status: 201, with: team)
    }
    let adds: [(operation: String, add: @MainActor () async -> Bool)] = [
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

  @Test
  func `새 사람을 더하면 바로 초대 코드가 뜨고, 두 번 눌러도 한 명만 생겨요`() async throws {
    let (project, desk) = try await open()
    let harin = TeamPerson(
      id: "harin",
      name: "하린",
      roles: [],
      manages: false,
      opened: false,
      guest: false,
    )
    var grown = team
    grown.members.append(.init(id: "harin", name: "하린", roles: [], manages: false))
    let added = Components.Schemas.NewMemberDto(id: "harin", team: grown)
    try fake.answer("postMember", status: 201, with: added)
    try fake.answer("getPeople", with: people([doyun, harin]))
    let invite = Components.Schemas.InviteDto(code: "code", expiresAt: 0)
    try fake.answer("postInvite", status: 201, with: invite)
    let form = Components.Schemas.MemberFormDto(roles: [], manages: false, name: "하린")
    desk.sheet = .adding
    async let first: Void = desk.addMember(form)
    async let second: Void = desk.addMember(form)
    _ = await (first, second)
    #expect(fake.receivedCount(of: "postMember") == 1)
    #expect(project.team.value == grown)
    #expect(desk.people.value?.people == [doyun, harin])
    #expect(desk.sheet == .invited(.init(code: "code", expiresAt: 0, name: "하린")))
  }

  @Test
  func `더한 사람의 초대 코드를 만들지 못하면 양식을 닫고 그 사람의 줄에 까닭을 보여 줘요`() async throws {
    let (_, desk) = try await open()
    let added = Components.Schemas.NewMemberDto(id: "harin", team: team)
    try fake.answer("postMember", status: 201, with: added)
    let reason = "이 사람이 있는 워크스페이스와 프로젝트를 모두 관리하는 사람만 초대 코드를 만들 수 있어요. 이 사람이 조직의 관리자나 CEO, CTO, CFO면 조직의 관리자여야 해요."
    try fake.refuse("postInvite", status: 403, because: reason)
    desk.sheet = .adding
    await desk.addMember(.init(roles: [], manages: false, name: "하린"))
    #expect(desk.sheet == nil)
    #expect(desk.errands.refusals == [.member("harin"): reason])
  }

  @Test
  func `워크스페이스에 있는 사람을 더하면 더할 사람의 목록에서 빠져요`() async throws {
    let (_, desk) = try await open()
    let jimin = Candidate(id: "jimin", name: "지민")
    try fake.answer("getPeople", with: people([doyun], candidates: [jimin]))
    await desk.people.refresh()
    let after = people([doyun])
    fake.whileAnswering("putMember") { [fake] in try? fake.answer("getPeople", with: after) }
    try fake.answer("putMember", with: team)
    await desk.add(jimin)
    #expect(desk.people.value?.candidates == [])
    #expect(try fake.received("putMember", as: Seat.self) == [Seat(roles: [], manages: false)])
  }
}
