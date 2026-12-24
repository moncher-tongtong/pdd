import SwiftUI

/// 지금 열 수 없는 프로젝트예요. 이 Mac에 있는 것이면 폴더를 다시 골라서 풀어요.
struct ProjectTrouble: View {
  let name: String
  let problem: String
  let workspace: String
  @Environment(\.openedPlace) private var place

  var body: some View {
    CenteredForm(width: 440, spacing: 18) {
      VStack(alignment: .leading, spacing: 6) {
        Text("프로젝트를 열 수 없어요").font(.title2.weight(.semibold))
        Text(problem).foregroundStyle(.secondary)
      }
      #if os(macOS)
      if place.wrappedValue?.server == .thisMac {
        FolderOpener(
          title: "폴더 다시 고르기",
          workspace: workspace,
          open: { place.wrappedValue = $0 },
        ) {}
      }
      #endif
    }
    .navigationTitle(name)
  }
}
