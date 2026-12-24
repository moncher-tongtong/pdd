import PDDServerApi
import SwiftUI

/// 누가 쓰는지 알아보고, 들어간 프로젝트의 목록을 받은 뒤에 화면을 열어요.
struct Entrance<Content: View>: View {
  let session: Session
  @ContentBuilder let content: (Directory) -> Content

  var body: some View {
    // `Group`에 붙인 일은 안의 화면이 바뀔 때마다 새로 시작해요.
    ZStack {
      if session.visit == nil {
        FeedNotice(problem: session.problem)
      } else if session.me == nil {
        SignInForm(session: session)
      } else {
        inside
      }
    }
    .task { await session.enter() }
  }

  private var inside: some View {
    ZStack {
      if let directory = session.directory.value {
        content(directory)
      } else {
        FeedNotice(problem: session.directory.problem)
      }
    }
    .task { await session.follow() }
  }
}
