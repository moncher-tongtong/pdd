import Foundation
import ImageIO
import Observation
import OpenAPIRuntime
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
  /// 규칙마다 찍은 화면이에요. 아직 받는 중이면 없어요.
  private(set) var shots: [String: Shot] = [:]

  @ObservationIgnored private let id: Request.ID
  @ObservationIgnored private let client: Client
  @ObservationIgnored private let requests: Feed<[RequestGroup]>

  init(id: Request.ID, client: Client, requests: Feed<[RequestGroup]>) {
    self.id = id
    self.client = client
    self.requests = requests
    build = Feed([.build, .prd, .task]) {
      try await client.getBuild(path: .init(id: id)).ok.body.json
    }
  }

  /// 만들고 합치는 일 가운데 서버가 지금 내놓은 것이에요.
  func action(on request: Request) -> Components.Schemas.StatusActionDto? {
    request.actions.first { [.build, .merge, .cancel].contains($0.kind.value1) }
  }

  /// 규칙마다 찍은 화면을 새로 받아요.
  func loadShots(of rules: [Components.Schemas.ScreenRuleDto]) async {
    shots = [:]
    for rule in rules {
      shots[rule.id] = await shot(of: rule.id)
    }
  }

  private func shot(of rule: String) async -> Shot {
    do {
      let body = try await client.getBuildShot(path: .init(id: id, rule: rule)).ok.body.png
      let data = try await Data(collecting: body, upTo: 32 << 20)
      guard
        let source = CGImageSourceCreateWithData(data as CFData, nil),
        let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
      else { return .missing("찍은 화면을 열지 못했어요.") }
      return .taken(image)
    } catch {
      return .missing(error.reason)
    }
  }

  func start() async {
    await send(.build) { [client, id] in
      try await client.postBuild(path: .init(id: id)).created.body.json
    }
  }

  func cancel() async {
    await send(.cancel) { [client, id] in
      try await client.deleteBuild(path: .init(id: id)).ok.body.json
    }
  }

  func merge() async {
    let form = Components.Schemas.MergeFormDto(head: build.value?.head)
    let isAccepted = await send(.merge) { [client, id] in
      try await client.postBuildMerge(path: .init(id: id), body: .json(form)).created.body.json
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
