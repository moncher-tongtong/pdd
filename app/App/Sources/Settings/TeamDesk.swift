import Observation
import PDDApi

typealias Role = Components.Schemas.RoleDto
typealias Policy = Components.Schemas.PolicyDto
typealias Seat = Components.Schemas.SeatFormDto
typealias TeamPeople = Components.Schemas.TeamPeopleDto
typealias TeamPerson = Components.Schemas.TeamPersonDto
/// 워크스페이스에 있어서 바로 더할 수 있는 사람이에요.
typealias Candidate = Components.Schemas.PersonDto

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

  let people: Feed<TeamPeople>
  let errands: RowErrands<Row> = .init()
  var sheet: PeopleSheet?

  @ObservationIgnored private let client: Client
  @ObservationIgnored private let team: Feed<Team>

  init(_ project: ProjectDesk) {
    let client = project.client
    self.client = client
    team = project.team
    people = Feed([.team]) { try await client.getPeople().ok.body.json }
  }

  /// 새 사람을 더하고 바로 초대 코드를 보여 줘요. 코드를 만들지 못했으면 까닭을 더한 사람의 줄에 남겨요.
  func addMember(_ form: Components.Schemas.MemberFormDto) async {
    await errands.runOnce(.newMember) { [self] in
      let added = try await client.postMember(body: .json(form)).created.body.json
      team.replace(with: added.team)
      await people.refresh()
      do {
        sheet = try await .invited(invitation(to: added.id, named: form.name, isReset: false))
      } catch {
        sheet = nil
        errands.refuse(.member(added.id), because: error)
      }
    }
  }

  /// 맡을 역할은 더한 뒤에 그 사람의 줄에서 골라요.
  func add(_ candidate: Candidate) async {
    await seat(candidate.id) { client, _ in
      try await client.putMember(
        path: .init(id: candidate.id),
        body: .json(.init(roles: [], manages: false)),
      )
      .ok.body.json
    }
  }

  func edit(_ person: TeamPerson, _ change: @escaping (inout Seat) -> Void) async {
    await seat(person.id) { client, team in
      let member = team?.members.first { $0.id == person.id }
      var seat = Seat(
        roles: member?.roles ?? person.roles,
        manages: member?.manages ?? person.manages,
      )
      change(&seat)
      return try await client.putMember(path: .init(id: person.id), body: .json(seat)).ok.body.json
    }
  }

  func remove(_ person: TeamPerson) async {
    await seat(person.id) { client, _ in
      try await client.deleteMember(path: .init(id: person.id)).ok.body.json
    }
  }

  /// 내가 이 프로젝트에서 나가요. 나간 뒤에는 여기서 받을 것이 없어요. 나갔으면 참이에요.
  func leave(as me: String) async -> Bool {
    await errands.run(.member(me)) { [client] in
      _ = try await client.deleteMember(path: .init(id: me)).ok
    }
  }

  func invite(_ person: TeamPerson) async {
    await errands.run(.member(person.id)) { [self] in
      sheet = try await .invited(
        invitation(to: person.id, named: person.name, isReset: person.opened)
      )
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

  private func invitation(
    to id: String,
    named name: String,
    isReset: Bool,
  ) async throws -> Invitation {
    let invite = try await client.postInvite(path: .init(id: id)).created.body.json
    await people.refresh()
    return Invitation(
      code: invite.code,
      expiresAt: invite.expiresAt,
      name: name,
      isReset: isReset,
    )
  }

  /// 사람의 자리를 바꿔요. 사람의 줄은 `people`을 보고 그려서 저장이 끝나기 전에 그것까지 다시 받아요.
  private func seat(
    _ id: String,
    _ change: @escaping (Client, Team?) async throws -> Team,
  ) async {
    await save(.member(id)) { [people] client, team in
      let changed = try await change(client, team)
      await people.refresh()
      return changed
    }
  }

  private func save(
    _ row: Row,
    _ change: @escaping (Client, Team?) async throws -> Team,
  ) async {
    await errands.run(row) { [client, team] in
      try await team.replace(with: change(client, team.value))
    }
  }

  private func add(
    _ row: Row,
    _ change: @escaping (Client, Team?) async throws -> Team,
  ) async -> Bool {
    await errands.runOnce(row) { [client, team] in
      try await team.replace(with: change(client, team.value))
    }
  }
}

extension TeamPerson: ListedPerson {}
