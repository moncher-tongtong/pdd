import SwiftUI

/// 목록에서 하나를 연 화면에 붙여요. J와 K로 앞뒤의 것을 보고 Esc로 목록에 돌아가요.
struct OpenedItem: ViewModifier {
  let ids: [String]
  let workspace: Workspace
  /// 고치고 있으면 적던 것을 두고 떠나지 않게 단축키를 듣지 않아요.
  var isEditing = false

  func body(content: Content) -> some View {
    content
      .toolbar {
        StepButtons(position: workspace.position(in: ids), count: ids.count) { offset in
          workspace.step(by: offset, in: ids)
        }
      }
      .onKey { key in
        guard !isEditing else { return false }
        switch key {
        case "j": workspace.step(by: 1, in: ids)
        case "k": workspace.step(by: -1, in: ids)
        case .escape: workspace.go(to: workspace.page)
        default: return false
        }
        return true
      }
  }
}
