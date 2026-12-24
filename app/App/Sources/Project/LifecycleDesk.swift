import Observation
import PDDServerApi

/// 프로젝트 하나를 보관하거나 다른 워크스페이스로 옮겨요.
@MainActor
@Observable
final class LifecycleDesk {
  enum Deed {
    case archive
    case move
  }

  let errand: Errand<Deed> = .init()
  @ObservationIgnored private let project: String
  @ObservationIgnored private let session: Session

  init(_ project: String, of session: Session) {
    self.project = project
    self.session = session
  }

  /// 보관했으면 참이에요. 서버가 하던 요청을 모두 마친 뒤에 답해서 오래 걸리기도 해요.
  func archive() async -> Bool {
    await errand.run(.archive) {
      _ = try await session.server.client.postArchive(path: .init(id: project)).noContent
      await session.directory.refresh()
    }
  }

  func move(to workspace: String) async {
    await errand.run(.move) {
      _ = try await session.server.client.postMove(
        path: .init(id: project),
        body: .json(.init(workspace: workspace)),
      )
      .created
      await session.directory.refresh()
    }
  }
}
