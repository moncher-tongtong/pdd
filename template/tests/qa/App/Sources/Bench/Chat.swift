import Api
import SwiftUI

struct Chat: View {
  let api: any ChatApi
  @State private var messages: ApiLive<[Message]> = .init()
  @State private var sending: ApiAction = .init()
  @State private var text = ""

  var body: some View {
    VStack {
      List(messages.value ?? []) { Text($0.text) }
      ProblemText(sending.problem, messages.problem)
      HStack {
        TextField("할 말", text: $text)
        Button("보내기") { Task { await send() } }
      }
      .padding()
    }
    .navigationTitle("대화")
    .task { await messages.follow { api.watchMessages() } }
  }

  private func send() async {
    await sending.run(reload: nil) {
      try await api.sendMessage(text: text)
      text = ""
    }
  }
}
