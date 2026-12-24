import PDDApi
import SwiftUI

/// 에이전트가 지금 하고 있는 일이에요. 없으면 아무것도 보이지 않아요.
struct WorkRows: View {
  let workspace: Workspace

  var body: some View {
    if let works = workspace.works.value, !works.isEmpty {
      SidebarHeading(title: "지금 하는 일")
      ForEach(works, id: \.self) { work in
        Button { workspace.open(work) } label: {
          VStack(alignment: .leading, spacing: 2) {
            Text(work.label).lineLimit(1)
            BusyNote(text: work.kind.value1.label, since: work.startedAt).font(.subheadline)
          }
        }
        .buttonStyle(.quietRow(isSelected: false))
      }
    }
  }
}
