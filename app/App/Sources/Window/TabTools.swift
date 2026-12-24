import PDDServerApi
import SwiftUI

/// 탭의 첫 화면 위에 놓는 것이에요. 왼쪽의 얼굴로 설정을 열고, 오른쪽에서 새로 올려요.
struct TabTools: ToolbarContent {
  let tab: Page
  let session: Session
  let window: WindowDesk

  var body: some ToolbarContent {
    ToolbarItem(placement: .leading) {
      Button { window.go(to: .settings) } label: {
        AccountFace(name: session.visit?.name)
      }
    }
    if tab == .features {
      ToolbarItem(placement: .principal) { FeatureViewPicker(window: window) }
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
