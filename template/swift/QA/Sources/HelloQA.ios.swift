import Api
import XCTest

final class HelloQA: Scenario {
  func test_다른_사람이_먼저_인사했으면_두_번째예요() async throws {
    _ = try await HTTPHelloApi(client: ApiClient(server: phone.server)).sayHello()
    try await phone.open()
    try await phone.press("인사하기")
    try await phone.shows("Hello! 2번째 인사예요.")
  }

  func test_연결이_끊기면_까닭이_보이고_이어지면_다시_인사해요() async throws {
    try await phone.open()
    try await phone.disconnect()
    try await phone.press("인사하기")
    try await phone.shows("서버에 닿지 못했어요. 연결을 확인하고 다시 해요.")
    try await phone.reconnect()
    try await phone.press("인사하기")
    try await phone.shows("Hello! 1번째 인사예요.")
  }
}
