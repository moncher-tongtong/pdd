import PDDApi
@testable import PDD

extension Components.Schemas.NoticeDto {
  static func fixture(
    _ kind: Components.Schemas.NoticeKind = .task,
    id: String = "a",
    of request: String = "request",
  ) -> Self {
    .init(id: id, kind: .init(value1: kind), requestId: request, label: "인사말 바꾸기")
  }
}
