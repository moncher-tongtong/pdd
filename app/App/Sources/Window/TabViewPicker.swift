import SwiftUI

/// 한 탭에 묶인 화면을 바꿔 봐요.
struct TabViewPicker: View {
  let tab: Page
  let window: WindowDesk

  var body: some View {
    Picker(
      "보기",
      selection: Binding { window.root(of: tab).page } set: { window.go(to: $0) },
    ) {
      ForEach(WindowTab.views(in: tab), id: \.page) { page, title in
        Text(title).tag(page)
      }
    }
    .pickerStyle(.segmented)
    .fixedSize()
  }
}
