import PDDApi
import SwiftUI

/// 볼 화면을 골라요. 내용보다 눈에 띄지 않게 흐리게 둬요.
struct Sidebar: View {
  let session: Session
  let workspace: Workspace

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 1) {
        SidebarHeading(title: "만드는 일")
        PageRow(page: .decisions, workspace: workspace, count: workspace.desk.queue.mineCount)
        PageRow(page: .ideas, workspace: workspace)
        PageRow(page: .requests, workspace: workspace)
        SidebarHeading(title: "제품")
        PageRow(
          page: .features,
          workspace: workspace,
          count: workspace.map.map?.features.count ?? 0,
        )
        PageRow(page: .map, workspace: workspace)
        ForEach(workspace.map.map?.lines ?? []) { line in
          ProductRows(line: line, workspace: workspace)
        }
        WorkRows(workspace: workspace)
      }
      .padding(.horizontal, 10)
      .padding(.bottom, 10)
    }
    .scrollEdgeEffectStyle(.soft, for: .vertical)
    .safeAreaBar(edge: .top) {
      VStack(spacing: 6) {
        HStack(spacing: 4) {
          ProjectMenu(name: session.visit?.project ?? "")
          Button("아이디어 올리기", systemImage: "square.and.pencil") {
            workspace.composing = Composing(kind: .idea)
          }
          .labelStyle(.iconOnly)
          .buttonStyle(.touch(.borderless))
          .help("아이디어 올리기", keys: "C")
          .padding(.trailing, 8)
        }
        Button { workspace.showsCommands = true } label: {
          HStack(spacing: 8) {
            Group {
              Image(systemName: "magnifyingglass").glyphColumn().accessibilityHidden(true)
              Text("찾기")
            }
            .foregroundStyle(.secondary)
            Spacer()
            KeyHint(keys: "⌘K")
          }
        }
        .buttonStyle(.quietRow(isSelected: false))
      }
      .padding(.horizontal, 10)
      .padding(.bottom, 4)
    }
    .safeAreaBar(edge: .bottom) {
      VStack(alignment: .leading, spacing: 2) {
        ConnectionNotice(status: workspace.live.status)
        AccountRow(session: session, workspace: workspace)
      }
      .padding(10)
    }
  }
}
