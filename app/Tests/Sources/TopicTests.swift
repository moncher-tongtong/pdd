import PDDServerApi
import Testing
@testable import PDD

struct TopicTests {
  @Test
  func `서버가 알리는 주제를 앱도 모두 알아요`() {
    let sent = Components.Schemas.OverviewTopic.allCases.map(\.rawValue)
    #expect(Set(Topic.allCases.map(\.rawValue)) == Set(sent))
  }
}
