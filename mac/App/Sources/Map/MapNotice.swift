import PDDApi
import SwiftUI

/// 그릴 맵이 없을 때 그 까닭을 알려요.
struct MapNotice: View {
  let feed: Feed<Charted>

  var body: some View {
    if let charted = feed.value {
      VStack(alignment: .leading, spacing: 12) {
        Text("기능 맵을 그릴 수 없어요").font(.title2.bold())
        ProblemLines(problems: charted.problems)
      }
      .frame(maxWidth: 480)
      .padding(24)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    } else {
      FeedNotice(problem: feed.problem)
    }
  }
}
