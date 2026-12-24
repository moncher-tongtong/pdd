import PDDApi
import Testing
@testable import PDD

@MainActor
struct ChatDeskTests {
  private typealias Message = Components.Schemas.ChatMessageDto

  private let fake: FakeServer = .init()

  private func desk(
    _ state: Components.Schemas.ChatState = .ready,
    _ messages: [Message] = [],
  ) async throws -> ChatDesk {
    try fake.answer("getChat", with: Chat(state: .init(value1: state), messages: messages))
    let desk = ChatDesk(requestId: "request", server: fake.server)
    await desk.feed.refresh()
    return desk
  }

  private func message(_ text: String, by author: Components.Schemas.ChatAuthor) -> Message {
    .init(text: text, author: .init(value1: author), mine: author == .person)
  }

  @Test
  func `보내는 동안 내 말을 바로 보여 주고 적는 칸을 비워요`() async throws {
    let desk = try await desk(.ready, [message("무엇을 바꿀까요?", by: .agent)])
    try fake.answer("postChatMessage", status: 201, with: Chat(
      state: .init(value1: .replying),
      messages: [message("무엇을 바꿀까요?", by: .agent), message("글자 크기요", by: .person)],
    ))
    fake.whileAnswering("postChatMessage") {
      await MainActor.run {
        #expect(desk.lines.last?.message.text == "글자 크기요")
        #expect(desk.lines.last?.isPending == true)
        #expect(desk.draft.isEmpty)
      }
    }
    desk.draft = "글자 크기요"
    await desk.say()
    #expect(desk.lines.map(\.message.text) == ["무엇을 바꿀까요?", "글자 크기요"])
    #expect(desk.lines.last?.isPending == false)
  }

  @Test
  func `보내지 못하면 그사이에 더 적은 말 앞에 적던 말을 되돌려요`() async throws {
    let desk = try await desk()
    try fake.refuse("postChatMessage", status: 409, because: "답을 다 쓴 뒤에 보내요.")
    fake.whileAnswering("postChatMessage") {
      await MainActor.run { desk.draft = " 그리고 색도요" }
    }
    desk.draft = "글자 크기요"
    await desk.say()
    #expect(desk.draft == "글자 크기요 그리고 색도요")
    #expect(desk.errand.refusal == "답을 다 쓴 뒤에 보내요.")
    #expect(desk.lines.isEmpty)
  }

  @Test
  func `AI가 답하는 동안에는 보내지 않고 적던 말을 그대로 둬요`() async throws {
    let desk = try await desk(.replying)
    desk.draft = "이것도요"
    await desk.say()
    #expect(desk.draft == "이것도요")
    #expect(fake.receivedCount(of: "postChatMessage") == 0)
  }

  @Test
  func `답하는 동안의 마지막 AI 말만 쓰고 있는 말이에요`() async throws {
    let answer = message("좋아요", by: .agent)
    let said = message("글자 크기요", by: .person)
    let writing = try await desk(.replying, [answer, said, answer])
    #expect(writing.lines.map(\.isPending) == [false, false, true])
    let waiting = try await desk(.replying, [answer, said])
    #expect(waiting.lines.map(\.isPending) == [false, false])
  }

  @Test
  func `적던 말은 다른 요청을 보고 와도 요청마다 남아 있어요`() {
    let project = ProjectDesk(server: fake.server, toaster: Toaster())
    project.chat(of: "a").draft = "첫 요청에 할 말"
    #expect(project.chat(of: "b").draft.isEmpty)
    #expect(project.chat(of: "a").draft == "첫 요청에 할 말")
  }
}
