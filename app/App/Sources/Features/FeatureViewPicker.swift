import SwiftUI

/// 기능 탭에서 목록과 맵을 바꿔 봐요.
struct FeatureViewPicker: View {
  let window: WindowDesk

  var body: some View {
    Picker(
      "보기",
      selection: Binding { window.root(of: .features).page } set: { window.go(to: $0) },
    ) {
      Text("목록").tag(Page.features)
      Text("맵").tag(Page.map)
    }
    .pickerStyle(.segmented)
    .fixedSize()
  }
}
