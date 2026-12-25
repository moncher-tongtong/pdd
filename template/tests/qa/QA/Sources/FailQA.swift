import Synchronization
import XCTest

/// 시나리오가 틀렸거나 앱이 고장 났을 때 까닭을 적으며 떨어지는지 봐요.
final class FailQA: Scenario {
  private let recorded: Mutex<[String]> = .init([])

  override func record(_ issue: XCTIssue) {
    let said = issue.compactDescription
    let isAsked = name.contains("앱이_꺼지면") && said.contains("crashed")
      || name.contains("창을_두고") && said.contains("답하지 않고")
    if isAsked {
      recorded.withLock { $0.append(said) }
    } else {
      super.record(issue)
    }
  }

  func test_앱이_꺼지면_까닭과_자리를_말해요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("고르기")
    let said = await failure {
      try await phone.press("꺼지기")
      try await phone.shows("없는 글")
    }
    XCTAssert(said.contains("일부러 껐어요"), said)
    XCTAssert(said.contains("EveryPicker.swift:"), said)
    try await phone.open()
    try await phone.shows("인사하기")
  }

  func test_할_수_없는_일은_까닭을_말해요() async throws {
    try await fails("앱을 켜지 않았어요") { try await phone.press("목록") }
    try await phone.open()
    try await phone.press("목록")
    try await fails("화면에 없어요: 없는 단추") { try await phone.press("없는 단추") }
    try await fails("곳에 있어요") { try await phone.press("별 달기") }
    try await fails("허락을 묻는 창이 뜨지 않았어요") { try await phone.allow() }
    try await phone.press("더하기")
    try await fails("꺼져 있어서") { try await phone.press("저장") }
    try await phone.press("취소")
    try await phone.shows("메모 1")
  }

  func test_보이지_않거나_그대로인_것은_확인되지_않아요() async throws {
    try await phone.open()
    try await phone.press("목록")
    try await fails("보이지 않아요") { try await phone.shows("없는 글", within: .seconds(1)) }
    try await fails("사라지지 않았어요") { try await phone.hides("메모 1", within: .seconds(1)) }
    try await fails("쪽이 위에 있어요") { try await phone.shows("메모 2", above: "메모 1") }
    try await phone.press("더하기")
    try await fails("보이지 않아요") { try await phone.shows("메모 1", within: .seconds(1)) }
    try await phone.press("취소")
    try await phone.press("나머지")
    try await phone.press("그리기")
    try await fails("똑같이 보여요") { try await phone.changes("도화지") {} }
    try await phone.shows("선 0개")
  }

  func test_가렸거나_다른_카드에_있으면_보이는_것이_아니에요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("겹치기")
    try await phone.shows("40%")
    try await fails("사라지지 않았어요") { try await phone.hides("40%", within: .seconds(1)) }
    try await fails("가려졌거나") { try await phone.shows("칸 9", within: .seconds(1)) }
    try await phone.type("글", into: "쪽지")
    try await fails("키보드에 가렸고") { try await phone.press("목록") }
    try await phone.press("나머지", in: "누른 것 없음")
    try await phone.press("고르기")
    try await phone.scroll(to: "품절")
    try await fails("'별 카드' 줄에 없어요") { try await phone.shows("품절", in: "별 카드") }
    try await phone.shows("품절", in: "달 카드")
  }

  func test_허락을_묻는_창을_두고_다른_것을_누르면_떨어져요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("허락")
    try await phone.press("알림 받기")
    try await fails("알림을 보내고자") { try await phone.shows("없는 글", within: .seconds(2)) }
    try await fails("답하지 않고 끝났어요") {
      try await phone.shows("위치 모름")
      try await phone.finish()
    }
    try await phone.press("나머지", in: "허락")
    XCTAssertEqual(recorded.withLock(\.count), 1)
    try await phone.shows("고르기")
  }

  func test_확인하지_않거나_끊긴_것을_겪지_않고_끝내면_떨어져요() async throws {
    try await phone.open()
    try await phone.press("인사하기")
    try await fails("확인한 것이 없어요") { try await phone.finish() }
    try await phone.shows("Hello! 1번째 인사예요.")
    try await phone.disconnect()
    try await phone.reconnect()
    try await phone.shows("인사하기")
    try await fails("서버를 부르지 않았어요") { try await phone.finish() }
    try await phone.disconnect()
    try await phone.press("인사하기")
    try await phone.shows("서버에 닿지 못했어요. 연결을 확인하고 다시 해요.")
  }

  private func fails(
    _ reason: String,
    line: UInt = #line,
    _ work: () async throws -> Void,
  ) async throws {
    let said = await failure(of: work)
    XCTAssert(said.contains(reason), said, line: line)
  }

  private func failure(of work: () async throws -> Void) async -> String {
    do {
      try await work()
      return "떨어지지 않았어요."
    } catch { // swiftlint:disable:this scenario_hidden_failure - 떨어진 까닭을 봐요
      return "\(error)"
    }
  }
}
