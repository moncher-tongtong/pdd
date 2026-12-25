final class PickQA: Scenario {
  override func setUp() async throws {
    try await super.setUp()
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("고르기")
  }

  func test_넘기고_끌고_덮어요() async throws {
    try await phone.swipe("1번째 쪽", .left)
    try await phone.shows("쪽 2 카드 없음 놓은 것 없음 과일 사과")
    try await phone.press("카드 9")
    try await phone.shows("쪽 2 카드 9 놓은 것 없음 과일 사과")
    try await phone.move("끌 것", to: "놓을 곳")
    try await phone.shows("쪽 2 카드 9 놓은 것 끌 것 과일 사과")
    try await phone.press("덮기")
    try await phone.shows("덮은 화면")
    try await phone.press("닫기")
    try await phone.press("오래 걸리는 일")
    try await phone.shows("기다리는 중")
    try await phone.press("고르기", in: "달 카드")
    try await phone.shows("품절", in: "달 카드")
    try await phone.scroll(to: "쪽 2 카드 달 놓은 것 끌 것 과일 사과")
    try await phone.shows("쪽 2 카드 달 놓은 것 끌 것 과일 사과")
  }

  func test_바퀴와_달력을_골라요() async throws {
    try await phone.choose("귤", from: "과일")
    try await phone.type("2027-01-22 21:05", into: "알람")
    try await phone.type("07:45", into: "시각")
    try await phone.type("2026-11-30", into: "그림 달력")
    try await phone.scroll(to: "쪽 1 카드 없음 놓은 것 없음 과일 귤")
    try await phone.shows("쪽 1 카드 없음 놓은 것 없음 과일 귤")
    try await phone.shows("알람 2027-01-22T12:05:00Z 시각 22:45:00 날 2026-11-30")
  }
}
