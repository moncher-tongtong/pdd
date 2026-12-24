import SwiftUI

/// 찾기 탭이에요. 명령 메뉴와 같은 것을 찾아요.
struct SearchPage: View {
  let window: WindowDesk
  @State private var text = ""

  var body: some View {
    let groups = window.commands(matching: text)
    NavigationStack {
      ScrollView {
        CommandList(groups: groups, highlighted: nil) { command in
          window.showsCommands = false
          command.run()
        }
      }
      .overlay {
        if groups.isEmpty {
          ContentUnavailableView.search(text: text)
        }
      }
      .background(Theme.surface)
      .navigationTitle("찾기")
    }
    .searchable(text: $text, prompt: "무엇을 할까요?")
  }
}
