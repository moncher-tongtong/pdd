#if os(macOS)
import PDDServerApi

/// 이 Mac에 이은 폴더 하나예요.
struct LinkedFolder: Identifiable {
  /// 프로젝트의 id예요.
  let id: String
  let folder: String
  /// 나가거나 보관해서 이제 볼 수 없는 프로젝트면 없어요.
  let project: Components.Schemas.ProjectDto?
}
#endif
