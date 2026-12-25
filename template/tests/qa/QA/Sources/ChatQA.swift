import Api

final class ChatQA: Scenario {
  func test_남이_한_말이_바로_보이고_끊긴_동안_한_말도_이어지면_보여요() async throws {
    let other = HTTPChatApi(client: ApiClient(server: phone.server))
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("대화")
    try await other.sendMessage(text: "거기 있어요?")
    try await phone.shows("거기 있어요?")
    try await phone.type("네", into: "할 말")
    try await phone.press("보내기")
    try await phone.shows("거기 있어요?", above: "네")
    let mine = HTTPChatApi(client: ApiClient(server: phone.serverAsUser))
    try await mine.sendMessage(text: "다른 기기에서 한 말")
    try await phone.shows("다른 기기에서 한 말")
    try await phone.disconnect()
    try await phone.shows("서버에 닿지 못했어요. 연결을 확인하고 다시 해요.")
    try await other.sendMessage(text: "끊긴 동안 한 말")
    try await phone.reconnect()
    try await phone.shows("끊긴 동안 한 말")
    try await phone.hides("서버에 닿지 못했어요.")
  }
}
