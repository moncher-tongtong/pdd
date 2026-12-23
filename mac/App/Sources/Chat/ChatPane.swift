import SwiftUI

/// 요청을 두고 AI와 이야기해요. 정한 것은 서버가 PRD에 옮겨 적어요.
struct ChatPane: View {
  let requestId: String
  let workspace: Workspace

  var body: some View {
    let desk = workspace.chat(of: requestId)
    // `Group`이면 대화를 받는 순간 적는 칸이 새로 만들어져서 초점을 잃어요.
    ZStack {
      if desk.chat == nil {
        FeedNotice(problem: desk.feed.problem)
      } else {
        ChatTimeline(desk: desk).id(requestId)
      }
    }
    .safeAreaBar(edge: .bottom) { ChatComposer(desk: desk) }
    .task(id: requestId) { await desk.feed.follow(workspace.live) }
  }
}
