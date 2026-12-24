import PDDApi
import SwiftUI

/// 탭의 첫 화면 위에 놓는 것이에요. 왼쪽의 얼굴로 설정을 열고, 오른쪽에서 새로 올려요.
struct TabTools: ToolbarContent {
  let tab: Page
  let session: Session
  let workspace: Workspace

  var body: some ToolbarContent {
    ToolbarItem(placement: .leading) {
      Button { workspace.go(to: .settings) } label: {
        AccountFace(name: session.visit?.name)
      }
    }
    if tab == .features {
      ToolbarItem(placement: .principal) { FeatureViewPicker(workspace: workspace) }
      ToolbarItem { ProductFilter(workspace: workspace) }
    }
    // 아이디어와 PRD는 목록이 스스로 버튼을 둬요.
    if tab == .decisions || tab == .features {
      ToolbarItem {
        Button("아이디어 올리기", systemImage: "square.and.pencil") {
          workspace.composing = Composing(kind: .idea)
        }
      }
    }
  }
}
