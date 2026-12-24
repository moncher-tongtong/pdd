import PDDServerApi

/// 서버 하나에서 이 사람이 보는 워크스페이스예요.
struct KnownWorkspaces: Identifiable {
  let id: ServerID
  /// 서버가 있는 컴퓨터의 이름이에요.
  let name: String
  let session: Session

  /// 이 워크스페이스들을 묶는 조직의 이름이에요. 정하기 전에는 없어요.
  @MainActor
  var organization: String? {
    session.directory.value?.organization?.value1.title
  }

  @MainActor
  var workspaces: [Components.Schemas.WorkspaceDto] {
    session.directory.value?.workspaces ?? []
  }
}
