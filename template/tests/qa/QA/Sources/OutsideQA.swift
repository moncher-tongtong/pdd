final class OutsideQA: Scenario {
  func test_위치를_허락하고_옮겨요() async throws {
    try await phone.stand(atLatitude: 37.57, longitude: 126.98)
    try await openPermissions()
    try await phone.press("내 위치")
    try await phone.allow()
    try await phone.shows("위치 37.57 126.98", within: .seconds(10))
    try await phone.stand(atLatitude: 35.18, longitude: 129.08)
    try await phone.shows("위치 35.18 129.08", within: .seconds(10))
  }

  func test_거절하면_거절한_대로_보여요() async throws {
    try await openPermissions()
    try await phone.press("내 위치")
    try await phone.refuse()
    try await phone.shows("위치 거절")
    try await phone.press("알림 받기")
    try await phone.refuse()
    try await phone.shows("알림 안 받음")
  }

  func test_앱이_앞에_있을_때도_나갔을_때도_꺼졌을_때도_알림을_눌러_열어요() async throws {
    try await openPermissions()
    try await phone.press("알림 받기")
    try await phone.allow()
    try await phone.shows("알림 받음")
    try await phone.press("나머지", in: "허락")
    try await phone.receive("첫 글")
    try await phone.showsBanner("첫 글")
    try await phone.leave()
    try await phone.receive("둘째 글")
    try await phone.pressBanner("둘째 글")
    try await phone.shows("연 알림 둘째 글")
    try await phone.quit()
    try await phone.receive("셋째 글")
    try await phone.pressBanner("셋째 글")
    try await phone.press("나머지")
    try await phone.shows("연 알림 셋째 글")
  }

  func test_꺼진_앱을_링크로_열고_나갔다_와요() async throws {
    try await phone.open("shop://note/3")
    try await phone.press("나머지")
    try await phone.shows("연 링크 shop://note/3")
    try await phone.shows("돌아온 횟수 0")
    try await phone.leave()
    try await phone.comeBack()
    try await phone.shows("돌아온 횟수 1")
    try await phone.open("shop://note/4")
    try await phone.shows("연 링크 shop://note/4")
  }

  func test_사진을_고르고_얼굴로_열어요() async throws {
    try await openPermissions()
    try await phone.press("사진 고르기")
    try await phone.pickPhoto()
    try await phone.shows("고른 사진 있음")
    try await phone.press("얼굴로 열기")
    try await phone.showFace(isRight: false)
    try await phone.showFace(isRight: true)
    try await phone.shows("자물쇠 열림", within: .seconds(10))
  }

  func test_지웠다_깔면_허락한_것은_사라지고_키체인에_넣은_것은_남아요() async throws {
    try await openPermissions()
    try await phone.press("알림 받기")
    try await phone.allow()
    try await phone.shows("알림 받음")
    try await phone.press("나머지", in: "허락")
    try await phone.press("가게")
    try await phone.press("표 넣어 두기")
    try await phone.shows("넣어 둔 표 7번")
    try await phone.reinstall()
    try await openPermissions()
    try await phone.press("알림 받기")
    try await phone.refuse()
    try await phone.shows("알림 안 받음")
    try await phone.press("나머지", in: "허락")
    try await phone.press("가게")
    try await phone.shows("넣어 둔 표 7번")
  }

  private func openPermissions() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("허락")
  }
}
