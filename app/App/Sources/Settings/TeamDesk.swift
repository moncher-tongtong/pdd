import Observation
import PDDApi

typealias Member = Components.Schemas.MemberDto
typealias Role = Components.Schemas.RoleDto
typealias Policy = Components.Schemas.PolicyDto
typealias Invite = Components.Schemas.InviteDto

/// 팀을 줄마다 따로 바꿔요. 서버가 팀을 통째로 주고받아서, 앞서 시킨 것이 끝난 뒤의 팀에 다음 것을 고쳐 보내요.
@MainActor
@Observable
final class TeamDesk {
  /// 저장하는 표시와 저장하지 못한 까닭을 보여 줄 자리예요.
  enum Row: Hashable {
    case member(String)
    case newMember
    case role(String)
    case newRole
    case quorum
    case policy(String)
    case newPolicy
  }

  private(set) var refusals: [Row: String] = [:]
  private var saving: [Row] = []

  @ObservationIgnored private let client: Client
  @ObservationIgnored private let team: Feed<Team>
  @ObservationIgnored private var last: Task<Void, Never>?

  init(_ workspace: Workspace) {
    client = workspace.server.client
    team = workspace.team
  }

  func isSaving(_ row: Row) -> Bool {
    saving.contains(row)
  }

  func dismissRefusal(_ row: Row) {
    refusals[row] = nil
  }

  func addMember(name: String, email: String) async -> Bool {
    await add(.newMember) { client, _ in
      let form = Components.Schemas.MemberFormDto(name: name, email: email, roles: [])
      return try await client.postMember(body: .json(form)).created.body.json
    }
  }

  func edit(_ member: Member, _ change: @escaping (inout Member) -> Void) async {
    await save(.member(member.id)) { client, team in
      var next = team?.members.first { $0.id == member.id } ?? member
      change(&next)
      let form = Components.Schemas.MemberFormDto(
        name: next.name,
        email: next.email,
        roles: next.roles,
      )
      return try await client.putMember(path: .init(id: next.id), body: .json(form)).ok.body.json
    }
  }

  func remove(_ member: Member) async {
    await save(.member(member.id)) { client, _ in
      try await client.deleteMember(path: .init(id: member.id)).ok.body.json
    }
  }

  /// 계정을 만들거나 비밀번호를 다시 정할 코드를 받아요. 서버는 코드를 다시 보여 주지 않아요.
  func invite(_ member: Member) async -> Invite? {
    await send(.member(member.id)) { client in
      try await client.postInvite(path: .init(id: member.id)).created.body.json
    }
  }

  func addRole(_ label: String) async -> Bool {
    await add(.newRole) { client, _ in
      try await client.postRole(body: .json(.init(label: label))).created.body.json
    }
  }

  func rename(_ role: Role, to label: String) async {
    await save(.role(role.id)) { client, _ in
      try await client.putRole(path: .init(id: role.id), body: .json(.init(label: label)))
        .ok.body.json
    }
  }

  func remove(_ role: Role) async {
    await save(.role(role.id)) { client, _ in
      try await client.deleteRole(path: .init(id: role.id)).ok.body.json
    }
  }

  func changeQuorum(_ count: Double, by offset: Double) async {
    await save(.quorum) { client, team in
      let next = max(1, (team?.ideaQuorum ?? count) + offset)
      return try await client.putIdeaQuorum(body: .json(.init(count: next))).ok.body.json
    }
  }

  func add(_ form: Components.Schemas.PolicyFormDto) async -> Bool {
    await add(.newPolicy) { client, _ in
      try await client.postPolicy(body: .json(form)).created.body.json
    }
  }

  func edit(_ policy: Policy, _ change: @escaping (inout Policy) -> Void) async {
    await save(.policy(policy.id)) { client, team in
      var next = team?.policies.first { $0.id == policy.id } ?? policy
      change(&next)
      let form = Components.Schemas.PolicyFormDto(
        label: next.label,
        when: next.when,
        needs: next.needs,
      )
      return try await client.putPolicy(path: .init(id: next.id), body: .json(form)).ok.body.json
    }
  }

  func remove(_ policy: Policy) async {
    await save(.policy(policy.id)) { client, _ in
      try await client.deletePolicy(path: .init(id: policy.id)).ok.body.json
    }
  }

  /// 더했으면 참이에요. 앞서 더한 것이 끝나지 않았으면 같은 것이 둘 생기지 않게 보내지 않아요.
  private func add(
    _ row: Row,
    _ change: @escaping (Client, Team?) async throws -> Team,
  ) async -> Bool {
    guard !isSaving(row) else { return false }
    return await save(row, change)
  }

  /// 저장했으면 참이에요.
  @discardableResult
  private func save(
    _ row: Row,
    _ change: @escaping (Client, Team?) async throws -> Team,
  ) async -> Bool {
    await send(row) { client in
      let changed = try await change(client, self.team.value)
      self.team.replace(with: changed)
      return true
    } ?? false
  }

  private func send<Answer: Sendable>(
    _ row: Row,
    _ work: @escaping (Client) async throws -> Answer,
  ) async -> Answer? {
    let before = last
    saving.append(row)
    let sending = Task { () -> Answer? in
      await before?.value
      defer { saving.remove(at: 0) }
      refusals[row] = nil
      do {
        return try await work(client)
      } catch {
        refusals[row] = error.reason
        return nil
      }
    }
    last = Task { _ = await sending.value }
    return await sending.value
  }
}
