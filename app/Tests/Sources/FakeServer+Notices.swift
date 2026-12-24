import PDDServerApi
@testable import PDD

extension FakeServer {
  func answer(
    notices: [Notice],
    at cursor: Double,
    waiting: Double = 0,
    in workspace: String = "a",
  ) throws {
    try answer("getNotices", with: Components.Schemas.OverviewNoticesDto(
      cursor: cursor,
      notices: notices,
      workspaces: [.init(id: workspace, waiting: waiting)],
    ))
  }
}
