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
    await run(.join) {
      _ = try await workspace.server.client.putWorkParticipant(path: .init(id: request.id)).ok
      await workspace.requests.refresh()
    }
  }

  func leave(_ request: Request, in workspace: Workspace) async {
    await run(.leave) {
      _ = try await workspace.server.client.deleteWorkParticipant(path: .init(id: request.id)).ok
      await workspace.requests.refresh()
    }
  }

  /// 지우는 동안 다른 곳으로 갔으면 그대로 두고, 아직 보고 있으면 목록으로 돌아가요.
  func remove(_ request: Request, from workspace: Workspace) async {
    await run(.remove) {
      _ = try await workspace.server.client.deleteRequest(path: .init(id: request.id)).noContent
      workspace.requestDesk.edits[request.id] = nil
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
}
