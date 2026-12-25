#if os(macOS)
import Foundation
import HTTPTypes
import PDDServerApi

extension Runner {
  /// 앱의 폴더가 아닐 때 러너가 적는 까닭이에요.
  private struct Look: Decodable {
    let problem: String?
  }

  /// 이 프로젝트의 일이나 거기서 내가 시킨 일을 이 Mac이 맡았는지예요. 같은 Mac을 쓰는 다른 사람이 이은 것은 아니에요.
  func serves(_ project: Components.Schemas.ProjectDto) -> Bool {
    leads(project) || isThis(project.myMac?.value1)
  }

  /// 프로젝트의 Mac이 이 Mac인지예요.
  func leads(_ project: Components.Schemas.ProjectDto) -> Bool {
    isThis(project.mac?.value1)
  }

  private func isThis(_ mac: Components.Schemas.ProjectMacDto?) -> Bool {
    mac.map { $0.mine && $0.id == folders.mac } ?? false
  }

  /// 이 Mac이 일을 맡은 프로젝트의 id에서 그 앱의 폴더로 가요. 다른 Mac으로 옮겼거나 이제 볼 수 없는 프로젝트의 것은 서버가 받지 않아서 빼요.
  var served: [String: String] {
    guard let person = session.me?.id else { return [:] }
    return folders.linked(by: person).filter { id, _ in
      session.directory.value?.project(id).map(serves) ?? false
    }
  }

  /// 로그인한 사람이 이 Mac에 이은 폴더예요. 프로젝트의 목록과 같은 차례예요.
  var linked: [LinkedFolder] {
    guard let person = session.me?.id else { return [] }
    var rest = folders.linked(by: person)
    let shown = session.directory.value?.workspaces.flatMap(\.projects).compactMap { project in
      rest.removeValue(forKey: project.id).map {
        LinkedFolder(id: project.id, folder: $0, project: project)
      }
    }
    return (shown ?? []) + rest.sorted { $0.value < $1.value }.map {
      LinkedFolder(id: $0.key, folder: $0.value, project: nil)
    }
  }

  /// 이 폴더를 이미 이은 프로젝트예요. 이제 볼 수 없는 프로젝트는 빼요.
  func project(at folder: String) -> Components.Schemas.ProjectDto? {
    linked.first { $0.folder == folder && $0.project != nil }?.project
  }

  /// 고른 폴더에서 앱의 저장소를 찾아요. 앱의 폴더가 아니면 그 까닭을 던져요.
  func look(at folder: URL) async throws -> AppFolder {
    let process = Process()
    let output = Pipe()
    process.executableURL = URL(filePath: program[0])
    process.arguments = program.dropFirst() + ["look", folder.path(percentEncoded: false)]
    process.standardOutput = output
    try process.run()
    var answer = Data()
    for await byte in output.fileHandleForReading.incoming {
      answer.append(byte)
    }
    if let problem = try JSONDecoder().decode(Look.self, from: answer).problem {
      throw ServerRefusal(errorDescription: problem)
    }
    return try JSONDecoder().decode(AppFolder.self, from: answer)
  }

  /// 이 Mac이 프로젝트의 일을 맡게 해요. 새 프로젝트면 먼저 만들고, 이은 프로젝트의 id를 돌려줘요.
  func link(
    _ app: AppFolder,
    to target: LinkTarget,
    named name: String,
  ) async throws -> String {
    _ = try await admit()
    guard let person = session.me?.id else { throw CancellationError() }
    let client = session.server.client
    let project: Components.Schemas.ProjectDto =
      switch target {
      case .new(let workspace):
        try await client.postProject(
          body: .json(.init(workspace: workspace.id, name: name, runner: folders.mac))
        )
        .created.body.json

      case .existing(let existing):
        try await client.putProjectRunner(
          path: .init(id: existing.id),
          body: .json(.init(runner: folders.mac)),
        )
        .ok.body.json

      case .mine(let existing):
        try await client.putMyRunner(
          path: .init(id: existing.id),
          body: .json(.init(runner: folders.mac)),
        )
        .ok.body.json
      }
    folders.link(app.folder, to: project.id, by: person)
    await session.directory.refresh()
    return project.id
  }

  /// 이 Mac이 그 프로젝트의 일을 그만 맡게 해요.
  func unlink(_ id: String) async throws {
    guard let person = session.me?.id else { return }
    if let project = session.directory.value?.project(id), serves(project) {
      do {
        let client = session.server.client
        if leads(project) {
          _ = try await client.deleteProjectRunner(path: .init(id: id)).noContent
        } else {
          _ = try await client.deleteMyRunner(path: .init(id: id)).noContent
        }
      } catch where [.forbidden, .notFound].contains(error.status) {
        // 이제 관리하지 않는 프로젝트여도, 이 Mac이 그만 일하게는 할 수 있어야 해요.
      }
    }
    folders.unlink(id, by: person)
    await session.directory.refresh()
  }
}
#endif
