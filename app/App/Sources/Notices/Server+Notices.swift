import PDDServerApi

/// 에이전트가 멈추고 나를 기다리는 일이에요.
typealias Notice = Components.Schemas.OverviewNoticeDto

extension Server {
  /// `cursor`를 받은 뒤에 이 프로젝트에 새로 생긴 일이에요. 처음 물을 때는 `cursor`만 받아요.
  func notices(
    of project: String,
    after cursor: Double?,
  ) async throws -> (cursor: Double, notices: [Notice]) {
    let received = try await client.getNotices(query: .init(after: cursor)).ok.body.json
    return (received.cursor, received.notices.filter { $0.project.id == project })
  }
}
