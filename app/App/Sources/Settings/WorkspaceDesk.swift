import Observation
import PDDServerApi

typealias Workspace = Components.Schemas.MembershipDto
typealias WorkspacePerson = Components.Schemas.WorkspacePersonDto
typealias WorkspaceProject = Components.Schemas.WorkspaceProjectDto

/// 워크스페이스의 이름과 사람을 줄마다 따로 바꾸고, 거기에 있는 프로젝트에 들어가거나 되살려요.
@MainActor
@Observable
final class WorkspaceDesk {
  /// 저장하는 표시와 저장하지 못한 까닭을 보여 줄 자리예요.
  enum Row: Hashable {
    case name
    case person(String)
    case newPerson
    case project(String)
  }

  let workspace: Feed<Workspace>
  let errands: RowErrands<Row> = .init()
  var sheet: PeopleSheet?

  @ObservationIgnored private let id: String
  @ObservationIgnored private let session: Session

  init(_ id: String, of session: Session) {
    self.id = id
    self.session = session
    let client = session.server.client
    workspace = Feed([.directory]) {
      try await client.getWorkspace(path: .init(id: id)).ok.body.json
    }
  }

  private var client: Client {
    session.server.client
  }

  func follow() async {
    await workspace.follow(session.live)
  }

  func rename(to name: String) async {
    await save(.name) { client, id in
      try await client.putWorkspace(path: .init(id: id), body: .json(.init(name: name)))
        .ok.body.json
    }
  }

  /// 손님은 관리자로 올리지 않아도 구성원이 돼요.
  func regrade(_ person: WorkspacePerson, manages: Bool) async {
    await save(.person(person.id)) { client, id in
      try await client.putPerson(
        path: .init(id: id, person: person.id),
        body: .json(.init(manages: manages)),
      )
      .ok.body.json
    }
  }

  func remove(_ person: WorkspacePerson) async {
    await save(.person(person.id)) { client, id in
      try await client.deletePerson(path: .init(id: id, person: person.id)).ok.body.json
    }
  }

  /// 새 사람을 더하고 바로 초대 코드를 보여 줘요. 코드를 만들지 못했으면 까닭을 더한 사람의 줄에 남겨요.
  func addPerson(named name: String) async {
    await errands.runOnce(.newPerson) { [self] in
      let added = try await client.postPerson(path: .init(id: id), body: .json(.init(name: name)))
        .created.body.json
      workspace.replace(with: added.workspace)
      do {
        sheet = try await .invited(invitation(to: added.id, named: name, isReset: false))
      } catch {
        sheet = nil
        errands.refuse(.person(added.id), because: error)
      }
    }
  }

  func invite(_ person: WorkspacePerson) async {
    await errands.run(.person(person.id)) { [self] in
      sheet = try await .invited(
        invitation(to: person.id, named: person.name, isReset: person.opened)
      )
    }
  }

  /// 프로젝트에 들어가요. 들어갔으면 참이에요.
  func join(_ project: WorkspaceProject) async -> Bool {
    await errands.runOnce(.project(project.id)) { [session] in
      _ = try await session.server.client.postJoin(path: .init(id: project.id)).created
      await session.directory.refresh()
    }
  }

  /// 보관한 프로젝트를 되살려요. 되살린 프로젝트에 내가 들어가 있으면 참이에요. 워크스페이스의 관리자는 들어가지 않은 것도 되살려요.
  func restore(_ project: Components.Schemas.ArchivedProjectDto) async -> Bool {
    await errands.runOnce(.project(project.id)) { [session] in
      _ = try await session.server.client.postRestore(path: .init(id: project.id)).created
      await session.directory.refresh()
    } && session.directory.value?.project(project.id) != nil
  }

  /// 초대 코드를 만든 것은 목록이 바뀐 것으로 치지 않아서, 언제까지 쓸 수 있는지 다시 받아요.
  private func invitation(
    to person: String,
    named name: String,
    isReset: Bool,
  ) async throws -> Invitation {
    let invite = try await client.postPersonInvite(path: .init(id: id, person: person))
      .created.body.json
    await workspace.refresh()
    return Invitation(
      code: invite.code,
      expiresAt: invite.expiresAt,
      name: name,
      isReset: isReset,
    )
  }

  private func save(
    _ row: Row,
    _ change: @escaping (Client, String) async throws -> Workspace,
  ) async {
    await errands.run(row) { [self] in
      try await workspace.replace(with: change(client, id))
    }
  }
}

extension WorkspacePerson: ListedPerson {}
