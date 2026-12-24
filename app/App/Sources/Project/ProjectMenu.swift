import PDDServerApi
import SwiftUI

/// 프로젝트의 줄을 오른쪽 클릭하거나 길게 누르면 뜨는 메뉴예요. 알림을 끄고 프로젝트를 보관해요.
struct ProjectMenu: ViewModifier {
  let project: Components.Schemas.ProjectDto
  let window: WindowDesk
  @State private var isArchiving = false

  func body(content: Content) -> some View {
    content
      .contextMenu {
        MuteMenu(project: project.id, window: window)
        if project.archivable {
          Button("프로젝트 보관하기…", systemImage: "archivebox") { isArchiving = true }
            .disabled(window.project(project.id).lifecycle.errand.running != nil)
        }
      }
      .archiveDialog(for: project.name, isPresented: $isArchiving) {
        Task { await window.archive(project.id) }
      }
  }
}
