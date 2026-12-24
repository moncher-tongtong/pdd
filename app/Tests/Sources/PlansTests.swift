import PDDApi
import Testing
@testable import PDD

struct PlansTests {
  private func place(_ kind: MapPlaceKind, _ id: String, named label: String = "") -> MapPlace {
    MapPlace(kind: .init(value1: kind), id: id, label: label)
  }

  @Test
  func `이름이 바뀐 뒤에도 그 자리에 붙은 아이디어를 찾고, 다른 자리의 것은 들지 않아요`() {
    let plans = Plans(
      at: place(.product, "a", named: "새 이름"),
      ideas: [
        .fixture(id: "here", place: place(.product, "a", named: "옛 이름")),
        .fixture(id: "same id", place: place(.feature, "a")),
        .fixture(id: "elsewhere", place: place(.product, "b")),
        .fixture(id: "nowhere"),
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
        .fixture(id: "direct", direct: true, place: here),
        .fixture(id: "from idea", place: here),
      ],
    )
    #expect(plans.works.map(\.id) == ["direct"])
  }
}
