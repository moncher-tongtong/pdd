import PDDServerApi
import SwiftUI

/// 보관한 프로젝트 하나예요.
struct ArchivedProjectRow: View {
  let project: Components.Schemas.ArchivedProjectDto
  let desk: WorkspaceDesk
  let restore: () -> Void

  var body: some View {
    BrowserRow(refusal: desk.errands.refusals[.project(project.id)]) {
      Text(project.name).fontWeight(.medium)
    } control: {
      Button(action: restore) {
        BusyLabel(title: "되살리기", isBusy: desk.errands.isRunning(.project(project.id)))
      }
      .accessibilityLabel("\(project.name) 프로젝트 되살리기")
    }
  }
}
