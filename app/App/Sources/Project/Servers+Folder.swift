#if os(macOS)
import Foundation

extension Servers {
  /// 앱의 저장소 폴더를 이 Mac의 서버에 맡기고, 그 프로젝트의 자리를 돌려줘요.
  func add(
    _ folder: URL,
    to local: LocalServer,
    in workspace: String?,
  ) async throws -> WindowPlace {
    let project = try await local.add(folder, in: workspace)
    // 이미 받아 둔 목록에 새 프로젝트가 없으면, 팀에서 빠진 프로젝트를 연 것으로 보여요.
    if let url = local.server?.url, session(at: url).directory.value != nil {
      await session(at: url).directory.refresh()
    }
    return WindowPlace(server: .thisMac, project: project)
  }
}
#endif
