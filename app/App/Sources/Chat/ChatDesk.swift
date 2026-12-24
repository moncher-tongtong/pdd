import Observation
import PDDApi

typealias Chat = Components.Schemas.RequestChatDto

/// 요청 하나를 두고 AI와 나누는 대화예요. 창이 떠 있는 동안 남아서, 다른 화면에 다녀와도 적던 말이 그대로 있어요.
@MainActor
@Observable
final class ChatDesk {
  enum Chore {
    case say
    case reply
    case cancel
  }

  let errand: Errand<Chore> = .init()
  var draft = ""
  /// 대화를 막 펼쳐서 적는 칸에 초점을 옮겨야 하는지예요.
  var wantsFocus = false
  /// 보냈지만 서버의 답이 아직 오지 않은 내 말이에요.
  private var sending: String?
  let feed: Feed<Chat>
  @ObservationIgnored private let requestId: String
  @ObservationIgnored private let server: Server

  init(requestId: String, server: Server) {
    self.requestId = requestId
    self.server = server
    feed = Feed([.chat, .reply, .prd]) {
      try await server.client.getChat(path: .init(id: requestId)).ok.body.json
    }
  }

  /// 아직 한 번도 받지 못했으면 없어요.
  var chat: Chat? {
    feed.value
  }

  var isReplying: Bool {
    chat?.state.value1 == .replying
  }

  var canSay: Bool {
    chat != nil && !isReplying && errand.running == nil && !draft.isBlank
  }

  /// 먼저 한 말부터예요. 보내고 있는 말도 바로 보여 줘요.
  var lines: [ChatLine] {
    let messages = chat?.messages ?? []
    let last = messages.count - 1
    let said = messages.enumerated().map { index, message in
      ChatLine(
        id: index,
        message: message,
        isPending: isReplying && index == last && message.author.value1 == .agent,
      )
    }
    guard let sending else { return said }
    let message = Components.Schemas.ChatMessageDto(
      text: sending,
      author: .init(value1: .person),
      mine: true,
    )
    return said + [ChatLine(id: messages.count, message: message, isPending: true)]
  }

  /// 보내지 못하면 적던 자리에 되돌려 놓아요. 그사이에 더 적은 것은 그 뒤에 남아요.
  func say() async {
    guard canSay else { return }
    let text = draft
    draft = ""
    sending = text
    let isSent = await errand.run(.say) {
      try await feed.replace(with: server.client.postChatMessage(
        path: .init(id: requestId),
        body: .json(.init(text: text)),
      ).created.body.json)
    }
    sending = nil
    if !isSent {
      draft = text + draft
    }
  }

  /// 이야기를 시작하거나, 마치지 못한 답을 다시 받아요.
  func askForReply() async {
    await errand.run(.reply) {
      try await feed.replace(
        with: server.client.postChatReply(path: .init(id: requestId)).created.body.json
      )
    }
  }

  func cancelReply() async {
    await errand.run(.cancel) {
      try await feed.replace(
        with: server.client.deleteChatReply(path: .init(id: requestId)).ok.body.json
      )
    }
  }
}
