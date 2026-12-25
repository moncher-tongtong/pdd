import Observation
import PDDServerApi

typealias Organization = Components.Schemas.OrganizationDto
/// 조직이 맡을 사람을 정하는 CEO, CTO, CFO예요.
typealias OrganizationRole = Components.Schemas.OrganizationRoleDto
typealias OrganizationPerson = Components.Schemas.OrganizationPersonDto

/// 조직의 이름과 관리자를 바꾸고, 모든 워크스페이스에 있는 사람을 초대하거나 내보내요.
@MainActor
@Observable
final class OrganizationDesk {
  /// 저장하는 표시와 저장하지 못한 까닭을 보여 줄 자리예요.
  enum Row: Hashable {
    case name
    case person(String)
  }

  let session: Session
  let organization: Feed<Organization>
  let errands: RowErrands<Row> = .init()
  /// 방금 만들어서 보여 주고 있는 초대 코드예요.
  var invitation: Invitation?

  @ObservationIgnored private let id: String

  init(_ id: String, of session: Session) {
    self.id = id
    self.session = session
    let client = session.server.client
    organization = Feed([.directory]) {
      try await client.getOrganization(path: .init(id: id)).ok.body.json
    }
  }

  private var client: Client {
    session.server.client
  }

  func follow() async {
    await organization.follow(session.live)
  }

  func rename(to name: String) async {
    await errands.run(.name) { [self] in
      let form = Components.Schemas.NameFormDto(name: name)
      let renamed = try await client.putOrganization(path: .init(id: id), body: .json(form))
        .ok.body.json
      organization.replace(with: renamed)
    }
  }

  func regrade(_ person: OrganizationPerson, manages: Bool) async {
    await errands.run(.person(person.id)) { [self] in
      let regraded = try await client.putOrganizationPerson(
        path: .init(id: id, person: person.id),
        body: .json(.init(manages: manages)),
      )
      .ok.body.json
      organization.replace(with: regraded)
    }
  }

  /// 맡은 역할이면 내려놓게 하고, 아니면 맡겨요.
  func toggle(_ role: OrganizationRole, of person: OrganizationPerson) async {
    await errands.run(.person(person.id)) { [self] in
      let isHeld = person.roles.contains(role.id)
      let changed = isHeld
        ? try await client.deleteOrganizationChief(
          path: .init(id: id, role: role.id, person: person.id)
        )
        .ok.body.json
        : try await client.putOrganizationChief(
          path: .init(id: id, role: role.id, person: person.id)
        )
        .ok.body.json
      organization.replace(with: changed)
    }
  }

  /// 내보냈거나 나갔으면 참이에요.
  @discardableResult
  func remove(_ person: OrganizationPerson) async -> Bool {
    await errands.run(.person(person.id)) { [self] in
      let left = try await client.deleteOrganizationPerson(path: .init(id: id, person: person.id))
        .ok.body.json
      organization.replace(with: left)
    }
  }

  /// 답에는 바뀐 사람이 없어서, 줄에 언제까지 쓸 수 있는지 나오게 다시 받아요.
  func invite(_ person: OrganizationPerson) async {
    await errands.run(.person(person.id)) { [self] in
      let invite = try await client.postOrganizationInvite(path: .init(id: id, person: person.id))
        .created.body.json
      await organization.refresh()
      invitation = Invitation(
        code: invite.code,
        expiresAt: invite.expiresAt,
        name: person.name,
      )
    }
  }
}

extension OrganizationPerson: ListedPerson {}
