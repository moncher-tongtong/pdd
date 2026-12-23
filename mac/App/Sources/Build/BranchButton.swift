import AppKit
import SwiftUI

/// 만든 것이 있는 브랜치예요. 누르면 이름을 복사해요.
struct BranchButton: View {
  let name: String
  let toaster: Toaster

  var body: some View {
    Button {
      NSPasteboard.general.copy(name)
      toaster.show("브랜치 이름을 복사했어요", detail: name)
    } label: {
      Chip(text: name, symbol: "arrow.triangle.branch").contentShape(.capsule)
    }
    .buttonStyle(.plain)
    .help("앱 저장소의 브랜치예요. 누르면 이름을 복사해요.")
  }
}

extension NSPasteboard {
  func copy(_ text: String) {
    clearContents()
    setString(text, forType: .string)
  }
}
