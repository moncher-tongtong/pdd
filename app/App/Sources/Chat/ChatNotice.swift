import PDDApi
import SwiftUI

/// 대화의 맨 아래에서 AI가 지금 무엇을 하는지, 사람이 무엇을 해야 이어지는지 알려요.
struct ChatNotice: View {
  let desk: ChatDesk

  var body: some View {
    if let chat = desk.chat {
      switch chat.state.value1 {
      case .new:
        VStack(alignment: .leading, spacing: 12) {
          Text("AI가 앱을 먼저 살펴보고, 정해야 할 것을 하나씩 물어요. 코드는 고치지 않아요.")
            .foregroundStyle(.secondary)
            .lineSpacing(4)
          RefusalLabel(reason: chat.problem)
          ReplyButton(title: "대화 시작하기", desk: desk)
        }

      case .replying:
        BusyNote(text: "AI가 답하고 있어요", since: chat.replyingSince)

      case .stopped:
        VStack(alignment: .leading, spacing: 12) {
          RefusalLabel(reason: chat.problem ?? "AI의 답변이 중간에 끊겼어요.")
          ReplyButton(title: "답변 다시 받기", desk: desk)
        }

      case .ready:
        if let since = chat.writingPrdSince {
          BusyNote(text: "대화를 PRD에 반영하고 있어요", since: since)
        }
      }
    }
  }
}
