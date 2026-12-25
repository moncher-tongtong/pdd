#if os(macOS)
import PDDServerApi

/// 고른 폴더를 무엇에 이을지예요.
enum LinkTarget {
  /// 이 워크스페이스에 새 프로젝트를 만들어요.
  case new(Components.Schemas.WorkspaceDto)
  /// 프로젝트의 Mac을 이 Mac으로 바꿔요.
  case existing(Components.Schemas.ProjectDto)
  /// 프로젝트의 Mac은 그대로 두고, 내가 시킨 일만 이 Mac이 하게 해요.
  case mine(Components.Schemas.ProjectDto)
}
#endif
