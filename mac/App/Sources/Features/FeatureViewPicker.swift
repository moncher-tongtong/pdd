import SwiftUI

/// 기능 탭에서 목록과 맵을 바꿔 봐요.
struct FeatureViewPicker: View {
  let workspace: Workspace

  var body: some View {
    Picker(
      "보기",
      selection: Binding { workspace.root(of: .features).page } set: { workspace.go(to: $0) },
    ) {
      Text("목록").tag(Page.features)
      Text("맵").tag(Page.map)
    }
    .pickerStyle(.segmented)
    .fixedSize()
  }
}
