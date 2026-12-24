import Observation
import PDDApi

typealias RequestBuild = Components.Schemas.RequestBuildDto

/// 요청 하나를 만들고 합치는 일이 어디까지 갔는지와, 거기서 시킨 일을 들고 있어요.
@MainActor
@Observable
final class BuildDesk {
  typealias Action = Components.Schemas.RequestAction

  let build: Feed<RequestBuild>
  let errand: Errand<Action> = .init()
  /// 합치기 전에 한 번 묻고 있는지예요.
  var isConfirming = false

  @ObservationIgnored private let id: Request.ID
  @ObservationIgnored private let server: Server
  @ObservationIgnored private let requests: Feed<[Request]>

  init(id: Request.ID, server: Server, requests: Feed<[Request]>) {
    self.id = id
    self.server = server
    self.requests = requests
    build = Feed([.build, .prd, .task]) {
      try await server.client.getBuild(path: .init(id: id)).ok.body.json
    }
  }

  /// 만들고 합치는 일 가운데 서버가 지금 내놓은 것이에요.
  func action(on request: Request) -> Components.Schemas.StatusActionDto? {
    request.actions.first { [.build, .merge, .cancel].contains($0.kind.value1) }
  }

  func start() async {
    await send(.build) { [server, id] in
      try await server.client.postBuild(path: .init(id: id)).created.body.json
    }
  }

  func cancel() async {
    await send(.cancel) { [server, id] in
      try await server.client.deleteBuild(path: .init(id: id)).ok.body.json
    }
  }

  func merge() async {
    let isAccepted = await send(.merge) { [server, id] in
      try await server.client.postBuildMerge(path: .init(id: id)).created.body.json
    }
    if isAccepted {
      isConfirming = false
    }
  }

  /// 요청의 목록까지 다시 받아야 끝나요. 그 전에 끝내면 방금 누른 버튼을 다시 누를 수 있어요.
  @discardableResult
  private func send(_ action: Action, _ ask: () async throws -> RequestBuild) async -> Bool {
    await errand.run(action) {
      try await build.replace(with: ask())
      await requests.refresh()
    }
  }
}
