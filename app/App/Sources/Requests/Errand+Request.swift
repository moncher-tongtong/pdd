import PDDApi

extension Errand<RequestAction> {
  func chooseDeploy(_ deployNow: Bool, for request: Request, in workspace: Workspace) async {
    await run(.deploy) {
      _ = try await workspace.server.client.putDeploy(
        path: .init(id: request.id),
        body: .json(.init(deployNow: deployNow)),
      ).ok
      await workspace.requests.refresh()
    }
  }

  func join(_ request: Request, in workspace: Workspace) async {
    await send(.join, on: request, in: workspace) {
      _ = try await workspace.server.client.putWorkParticipant(path: .init(id: request.id)).ok
      await workspace.requests.refresh()
    }
  }

  func leave(_ request: Request, in workspace: Workspace) async {
    await send(.leave, on: request, in: workspace) {
      _ = try await workspace.server.client.deleteWorkParticipant(path: .init(id: request.id)).ok
      await workspace.requests.refresh()
    }
  }

  /// 지우는 동안 다른 곳으로 갔으면 그대로 두고, 아직 보고 있으면 목록으로 돌아가요.
  func remove(_ request: Request, from workspace: Workspace) async {
    await send(.remove, on: request, in: workspace) {
      _ = try await workspace.server.client.deleteRequest(path: .init(id: request.id)).noContent
      workspace.requestDesk.forget(request.id)
      if workspace.trail.current == Spot(page: .requests, item: request.id) {
        workspace.go(to: .requests)
      }
      workspace.toaster.show(
        "PRD를 지웠어요",
        detail: request.label,
        at: request.direct ? nil : Spot(page: .ideas, item: request.id),
      )
      await workspace.requests.refresh()
    }
  }

  /// 서버가 받지 않은 까닭은 속성의 버튼 옆에 나와요. 속성을 접고 명령 메뉴에서 시켰어도 보이게, 아직 그 요청을 보고 있으면 펼쳐요.
  private func send(
    _ action: RequestAction,
    on request: Request,
    in workspace: Workspace,
    _ work: @MainActor () async throws -> Void,
  ) async {
    await run(action, work)
    if
      refusal(of: action) != nil,
      workspace.trail.current == Spot(page: .requests, item: request.id)
    {
      workspace.requestDesk.panel.show(.properties)
    }
  }
}
