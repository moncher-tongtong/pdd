import PDDServerApi
import SwiftUI

/// 에이전트가 이 워크스페이스에서 지금 하고 있는 일이에요. 없으면 아무것도 보이지 않아요.
struct WorkRows: View {
  let window: WindowDesk

  var body: some View {
    if let works = window.works.value, !works.isEmpty {
      SidebarHeading(title: "지금 하는 일")
      ForEach(works, id: \.self) { work in
        Button { window.open(work) } label: {
          VStack(alignment: .leading, spacing: 2) {
            NameRow {
              Text(work.label)
              if let name = window.shownName(of: work.project.id) {
                Text(name).foregroundStyle(.secondary)
              }
            }
            .lineLimit(1)
            BusyNote(text: work.doing, since: work.startedAt).font(.subheadline)
          }
        }
        .buttonStyle(.quietRow(isSelected: false))
      }
    }
  }
}
