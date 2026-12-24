import PDDApi

typealias Topic = Components.Schemas.Topic

/// 서버의 줄기에서 프로젝트 하나의 것만 들어요.
@MainActor
struct ProjectLive {
  let live: Live
  let project: String

  func changes(of topics: Set<Topic>) -> AsyncStream<Void> {
    live.changes(of: Set(topics.map(\.rawValue)), in: project)
  }
}
