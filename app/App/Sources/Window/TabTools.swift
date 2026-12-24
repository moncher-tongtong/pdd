import PDDServerApi
import SwiftUI

/// 탭의 첫 화면 위에 놓는 것이에요. 왼쪽에서 다른 프로젝트로 가거나 설정을 열고, 오른쪽에서 새로 올려요.
struct TabTools: ToolbarContent {
  let tab: Page
  let session: Session
  let window: WindowDesk

  var body: some ToolbarContent {
    ToolbarItem(placement: .leading) {
      if window.workspace.showsProjects {
        Button { window.placeSheet = .places } label: {
          ProjectMark(name: window.projectName)
        }
        .accessibilityLabel("프로젝트 고르기")
        .accessibilityValue(window.projectName)
      } else if let me = session.me {
        Button { window.go(to: .settings) } label: {
          Avatar(name: me.name).accessibilityLabel("설정")
        }
      }
    }
    if !WindowTab.views(in: tab).isEmpty {
      ToolbarItem(placement: .principal) { TabViewPicker(tab: tab, window: window) }
    }
    if tab == .features {
      ToolbarItem { ProductFilter(window: window, project: window.project) }
    }
    // 아이디어와 PRD는 목록이 스스로 버튼을 둬요.
    if tab == .decisions || tab == .features {
      ToolbarItem {
        Button("아이디어 올리기", systemImage: "square.and.pencil") {
          window.composing = Composing(kind: .idea)
        }
      }
    }
  }
}
