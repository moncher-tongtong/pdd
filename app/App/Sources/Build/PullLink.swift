import SwiftUI

/// 만든 것을 올린 GitHub PR이에요. 누르면 브라우저에서 열어요.
struct PullLink: View {
  let address: String

  var body: some View {
    if let url = URL(string: address) {
      Link(destination: url) {
        Chip(text: "PR 보기", symbol: "arrow.triangle.pull").contentShape(.capsule)
      }
      .buttonStyle(.touch(.plain))
      .help("구현한 코드가 있는 GitHub PR을 브라우저에서 열어요")
    }
  }
}
