import PDDApi
import Testing
@testable import PDD

struct PlansTests {
  private func place(_ kind: MapPlaceKind, _ id: String, named label: String = "") -> MapPlace {
    MapPlace(kind: .init(value1: kind), id: id, label: label)
  }

  private func idea(_ id: String, at place: MapPlace?) -> Idea {
    Idea(
      label: "",
      body: "",
      place: place.map { .init(value1: $0) },
      id: id,
      author: "민지",
      createdAt: 0,
      stage: .init(value1: .gathering),
      opinions: [],
      mine: false,
      participants: [],
      joined: false,
      summaryState: .init(value1: .ready),
      actions: [],
    )
  }

  private func request(_ id: String, at place: MapPlace, isDirect: Bool) -> Request {
    Request(
      id: id,
      label: "",
      idea: "",
      direct: isDirect,
      author: "민지",
      participants: [],
      place: .init(value1: place),
      deployNow: false,
      createdAt: 0,
      mine: false,
      joined: false,
      phase: .init(value1: .ready),
      group: .init(value1: .drafting),
      actions: [],
    )
  }

  @Test
  func `이름이 바뀐 뒤에도 그 자리에 붙은 아이디어를 찾고, 다른 자리의 것은 들지 않아요`() {
    let plans = Plans(
      at: place(.product, "a", named: "새 이름"),
      ideas: [
        idea("here", at: place(.product, "a", named: "옛 이름")),
        idea("same id", at: place(.feature, "a")),
        idea("elsewhere", at: place(.product, "b")),
        idea("nowhere", at: nil),
      ],
      requests: [],
    )
    #expect(plans.ideas.map(\.id) == ["here"])
  }

  @Test
  func `아이디어에서 나온 작업은 바로 시작한 작업으로 치지 않아요`() {
    let here = place(.feature, "a")
    let plans = Plans(
      at: here,
      ideas: [],
      requests: [
        request("direct", at: here, isDirect: true),
        request("from idea", at: here, isDirect: false),
      ],
    )
    #expect(plans.works.map(\.id) == ["direct"])
  }
}
