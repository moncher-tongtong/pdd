final class CameraQA: Scenario {
  override func setUp() async throws {
    try await super.setUp()
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("카메라")
    try await phone.press("켜기")
  }

  func test_카메라를_켜서_찍은_것을_읽어요() async throws {
    try await phone.allow()
    try await phone.press("찍기")
    try await phone.shows("읽은 것 https://example.com/table/7", within: .seconds(15))
  }

  func test_카메라를_거절하면_어디서_허락하는지_보여요() async throws {
    try await phone.refuse()
    try await phone.shows("설정에서 카메라를 허락해 주세요")
    try await phone.disables("찍기")
  }
}
