import SwiftUI

/// 지금 열 수 없는 프로젝트예요.
struct ProjectTrouble: View {
  let name: String
  let problem: String

  var body: some View {
    CenteredForm(width: 440, spacing: 6) {
      Text("프로젝트를 열 수 없어요").font(.title2.weight(.semibold))
      Text(problem).foregroundStyle(.secondary)
    }
    .navigationTitle(name)
  }
}
