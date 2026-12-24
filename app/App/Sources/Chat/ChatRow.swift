import PDDApi
import SwiftUI

/// 내 말은 오른쪽 말풍선에, 다른 사람의 말은 이름과 함께, AI의 말은 본문처럼 놓아요.
struct ChatRow: View {
  let line: ChatLine

  var body: some View {
    let message = line.message
    if message.mine {
      Text(message.text)
        .lineSpacing(3)
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
        .background(Theme.selected, in: .rect(cornerRadius: 14))
        .opacity(line.isPending ? 0.6 : 1)
        .padding(.leading, 40)
        .frame(maxWidth: .infinity, alignment: .trailing)
    } else if message.author.value1 == .agent {
      AgentMessage(text: message.text, isWriting: line.isPending)
    } else {
      VStack(alignment: .leading, spacing: 6) {
        if let name = message.name {
          HStack(spacing: 6) {
            Avatar(name: name).accessibilityHidden(true)
            Text(name).font(.callout).foregroundStyle(.secondary)
          }
        }
        Text(message.text)
          .lineSpacing(3)
          .padding(.horizontal, 12)
          .padding(.vertical, 8)
          .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(Theme.edge) }
      }
      .padding(.trailing, 40)
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}
