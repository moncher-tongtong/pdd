import SwiftUI

struct ProjectRow: View {
  let project: Project

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: project.isFolder ? "folder" : "network")
        .frame(width: 18)
        .foregroundStyle(.secondary)
        .accessibilityHidden(true)
      Text(project.name)
      Spacer()
      Text(project.isFolder ? project.place : "서버")
        .font(.callout)
        .foregroundStyle(.secondary)
        .truncationMode(.middle)
    }
    .lineLimit(1)
    .padding(.vertical, 3)
  }
}
