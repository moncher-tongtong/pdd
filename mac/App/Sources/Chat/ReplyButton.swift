import SwiftUI

/// AI의 답을 받기 시작해요.
struct ReplyButton: View {
  let title: String
  let desk: ChatDesk

  var body: some View {
    Button { Task { await desk.askForReply() } } label: {
      BusyLabel(title: title, isBusy: desk.errand.running == .reply)
    }
    .buttonStyle(.borderedProminent)
    .buttonBorderShape(.capsule)
    .disabled(desk.errand.running != nil)
  }
}
