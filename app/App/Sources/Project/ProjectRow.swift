import PDDServerApi
import SwiftUI

struct ProjectRow: View {
  let project: Components.Schemas.ProjectDto

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: project.problem == nil ? "folder" : "exclamationmark.triangle")
        .glyphColumn(width: 18)
        .foregroundStyle(.secondary)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 2) {
        Text(project.name).oneLine()
        if let problem = project.problem {
          Text(problem).font(.callout).foregroundStyle(.secondary)
        }
      }
    }
    .padding(.vertical, 3)
  }
}
