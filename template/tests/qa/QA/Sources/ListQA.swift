final class ListQA: Scenario {
  override func setUp() async throws {
    try await super.setUp()
    try await phone.open()
    try await phone.press("목록")
  }

  func test_줄마다_있는_것을_다뤄요() async throws {
    try await phone.press("별 달기", in: "메모 2")
    try await phone.shows("별 빼기", in: "메모 2")
    try await phone.press("지우기", in: "메모 3")
    try await phone.hides("메모 3")
    try await phone.press("지우기", in: "메모 9")
    try await phone.hides("메모 9")
    try await phone.hold("메모 4")
    try await phone.press("담기")
    try await phone.shows("담은 것 1")
    try await phone.hold("메모 4")
    try await phone.press("이름 바꾸기")
    try await phone.type("토토", into: "이름")
    try await phone.press("바꾸기")
    try await phone.shows("이름 토토")
  }

  func test_찾고_더하고_차례를_바꿔요() async throws {
    try await phone.pullDown()
    try await phone.type("메모 59", into: "메모 찾기")
    try await phone.shows("메모 59")
    try await phone.hides("메모 1")
    try await phone.type("메모", into: "메모 찾기")
    try await phone.shows("메모 1")
    try await phone.press("Close")
    try await phone.press("더하기")
    try await phone.disables("저장")
    try await phone.type("새 것 abc 😀", into: "제목")
    try await phone.press("저장")
    try await phone.shows("새 것 abc 😀", above: "메모 1")
    try await phone.press("Edit")
    try await phone.move("메모 1", to: "메모 4")
    try await phone.shows("메모 4", above: "메모 1")
    try await phone.move("메모 5", to: "메모 2")
    try await phone.shows("메모 5", above: "메모 2")
  }

  func test_멀리_내려가고_당기고_메뉴를_골라요() async throws {
    try await phone.scroll(to: "메모 55")
    try await phone.press("메모 55")
    try await phone.shows("자세히 메모 55")
    try await phone.press("담기")
    try await phone.press("메모장")
    try await phone.shows("메모 55")
    try await phone.scroll(to: "담은 것 1")
    try await phone.pullDown()
    try await phone.shows("당긴 것 1")
    try await phone.press("More")
    try await phone.press("모두 지우기")
    try await phone.shows("정말 지워요?")
    try await phone.press("다 지우기")
    try await phone.hides("메모 1")
  }
}
