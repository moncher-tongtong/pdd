import Api
import Synchronization
import XCTest

/// 시나리오가 틀렸거나 앱이 고장 났을 때 까닭을 적으며 떨어지는지 봐요.
final class FailQA: Scenario {
  private let recorded: Mutex<[String]> = .init([])

  override func record(_ issue: XCTIssue) {
    let said = placed(issue).compactDescription
    let isAsked = name.contains("앱이_꺼지면") && said.contains("crashed")
      || name.contains("창을_두고") && said.contains("답하지 않고")
      || name.contains("서버를_부르다") && said.contains("이 줄부터") && said.contains("할 말을 적어요.")
      || name.contains("던진_줄에") && said.contains("Code=4 ") && !said.contains("이 줄부터")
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
    try await phone.shows("그림판")
    try await fails("사라지지 않았어요") { try await phone.hides("그림판", within: .seconds(1)) }
    try await phone.shows("선 0개")
    try await fails("켜고 끄는 것인지 알 수 없어요") { try await phone.shows("선 0개", isOn: false) }
  }

  func test_가렸거나_다른_카드에_있으면_보이는_것이_아니에요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("겹치기")
    try await phone.shows("40%")
    try await fails("사라지지 않았어요") { try await phone.hides("40%", within: .seconds(1)) }
    try await fails("가려졌거나") { try await phone.shows("칸 9", within: .seconds(1)) }
    try await fails("가려졌거나") { try await phone.shows("칸 1", above: "칸 9") }
    try await fails("키보드가 나오거나") {
      try await phone.changes("주문하기") { try await phone.type("글", into: "쪽지") }
    }
    try await phone.type("글", into: "쪽지")
    try await fails("키보드에 가렸고") { try await phone.press("목록") }
    try await phone.press("나머지", in: "누른 것 없음")
    try await phone.press("고르기")
    try await fails("가려졌거나") { try await phone.shows("고르기", in: "달 카드") }
    try await phone.scroll(to: "품절")
    try await fails("'별 카드' 줄에 없어요") { try await phone.shows("품절", in: "별 카드") }
    try await phone.shows("품절", in: "달 카드")
  }

  func test_시트와_그_위의_알림창에_가린_글자는_사라진_것이_아니에요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("겹치기")
    try await phone.scroll(to: "큰 시트")
    try await phone.shows("3자리", in: "수업")
    try await phone.press("큰 시트")
    try await phone.shows("비우기")
    try await fails("위에 뜬 창 뒤에") { try await phone.hides("줄 30", within: .seconds(1)) }
    try await phone.press("비우기")
    try await phone.shows("정말 비워요?")
    try await fails("위에 뜬 창 뒤에") { try await phone.hides("비우기", within: .seconds(1)) }
    try await phone.press("그만")
    try await fails("사라지지 않았어요") { try await phone.hides("비우기", within: .seconds(1)) }
    try await phone.press("닫기")
    try await fails("사라지지 않았어요") { try await phone.hides("줄 30", within: .seconds(1)) }
    try await phone.shows("줄 30")
    try await phone.scroll(to: "반 시트")
    for sheet in ["큰 시트", "반 시트"] {
      try await phone.press(sheet)
      try await phone.type("2027-03-05", into: "받는 날")
      try await fails("위에 뜬 창 뒤에") { try await phone.hides("줄 30", within: .seconds(1)) }
      try await phone.press("담기")
      try await phone.shows("담았어요")
      try await phone.hides("받는 날", within: .seconds(1))
      try await phone.press("알았어요")
      try await phone.shows("줄 30")
    }
  }

  func test_통째로_단추인_카드에서는_그_카드의_글자만_봐요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("진열장")
    for card in ["배", "귤", "감"] {
      try await phone.shows("품절", in: card)
    }
    for card in ["사과", "밤", "무화과"] {
      try await fails("'\(card)' 단추에 없어요") { try await phone.shows("품절", in: card) }
    }
    try await fails("화면에 없어요: 없는 카드") { try await phone.shows("품절", in: "없는 카드") }
    try await fails("`shows(\"좋아요, 4\", in: \"둘째 글\")`로") { try await phone.shows("4", in: "둘째 글") }
    try await phone.scroll(to: "좋아요, 4")
    try await phone.shows("좋아요, 4", in: "둘째 글")
    try await fails("'첫 글' 줄에 없어요") { try await phone.shows("좋아요, 4", in: "첫 글") }
    try await phone.press("좋아요", in: "첫 글")
    try await phone.shows("고른 것 첫 글 좋아요")
  }

  func test_목록에서_고른_줄과_걸쳐_있는_카드의_글자도_봐요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("고르는 목록")
    try await fails("켜고 끄는 것인지 알 수 없어요") { try await phone.shows("여름", isOn: false) }
    try await fails("켜져 있지 않아요") { try await phone.shows("봄", isOn: true) }
    try await phone.press("봄")
    try await phone.shows("봄", isOn: true)
    try await phone.shows("여름", isOn: false)
    for place in ["여름", "긴 카드"] {
      try await phone.shows("바다", in: place)
    }
    try await phone.shows("여름", above: "긴 카드")
  }

  func test_다른_것이_같은_이름이어도_보이는_것이_아니에요() async throws {
    try await phone.open()
    try await phone.press("목록")
    for tab in ["목록", "적기"] {
      try await fails("탭의 이름으로만") { try await phone.shows(tab) }
    }
    try await fails("켜고 끄는 것인지 알 수 없어요") { try await phone.shows("담은 것 0", isOn: false) }
    try await fails("사라지지 않았어요") { try await phone.hides("메모 목록", within: .seconds(1)) }
    try await phone.hold("메모 2")
    try await fails("위에 뜬 창 뒤에") { try await phone.hides("메모 3", within: .seconds(1)) }
    try await phone.press("이름 바꾸기")
    try await phone.shows("이름을 적어요")
    try await fails("위에 뜬 창 뒤에") { try await phone.hides("메모 2", within: .seconds(1)) }
    try await phone.hides("그만두기")
    try await phone.press("취소")
    try await fails("사라지지 않았어요") { try await phone.hides("메모 2", within: .seconds(1)) }
    try await phone.press("더하기")
    try await fails("위에 뜬 창 뒤에") { try await phone.hides("메모 2", within: .seconds(1)) }
    try await phone.press("취소")
    try await phone.press("나머지")
    try await phone.press("대화")
    try await phone.type("네", into: "할 말")
    try await fails("적은 글이 남아 있어서") { try await phone.shows("할 말") }
    try await phone.press("보내기")
    try await phone.shows("할 말")
  }

  func test_지도에_적힌_지명은_앱의_글자가_아니에요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("지도")
    try await phone.shows("약속한 곳")
    try await phone.shows("그린 곳")
    try await fails("Apple이 지도에 적은 지명") { try await phone.shows("덕수궁") }
    try await phone.hides("덕수궁")
    try await phone.press("덕수궁")
    try await phone.shows("고른 곳 덕수궁")
  }

  func test_Xcode가_적는_실패에도_멈춰_서지_않아요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("고르기")
    try await phone.scroll(to: "과일")
    XCTExpectFailure("바퀴에 없어요.") // swiftlint:disable:this scenario_hidden_failure - 다음 줄까지 가는지 봐요
    try await phone.choose("수박", from: "과일")
    try await phone.shows("고르기")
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

  func test_서버를_부르다_떨어지면_서버가_한_말을_적어요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.shows("고르기")
    try await HTTPChatApi(client: ApiClient(server: phone.server)).sendMessage(text: "")
    XCTFail("서버가 빈 말을 거절하지 않았어요.")
  }

  func test_시험이_던진_오류는_던진_줄에_적어요() async throws {
    try await phone.open()
    try await phone.shows("인사하기")
    throw CocoaError(.fileNoSuchFile)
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
