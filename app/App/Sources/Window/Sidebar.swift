import PDDApi
import SwiftUI

/// 볼 화면을 골라요. 내용보다 눈에 띄지 않게 흐리게 둬요.
struct Sidebar: View {
  let session: Session
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 1) {
        SidebarHeading(title: "만드는 일")
        PageRow(page: .decisions, window: window, count: window.desk.queue.mineCount)
        PageRow(page: .ideas, window: window)
        PageRow(page: .requests, window: window)
        SidebarHeading(title: "제품")
        PageRow(
          page: .features,
          window: window,
          count: project.map.map?.features.count ?? 0,
        )
        PageRow(page: .map, window: window)
        ForEach(project.map.map?.lines ?? []) { line in
          ProductRows(line: line, window: window, project: project)
        }
        WorkRows(window: window, project: project)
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
            window.composing = Composing(kind: .idea)
          }
          .labelStyle(.iconOnly)
          .buttonStyle(.touch(.borderless))
          .help("아이디어 올리기", keys: "C")
          .padding(.trailing, 8)
        }
        Button { window.showsCommands = true } label: {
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
        ConnectionNotice(status: project.live.status)
        AccountRow(session: session, window: window)
      }
      .padding(10)
    }
  }
}
