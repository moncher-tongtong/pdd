import PDDServerApi
import SwiftUI

/// 볼 화면을 골라요. 내용보다 눈에 띄지 않게 흐리게 둬요. 프로젝트를 여럿 오가면 프로젝트마다 묶어요.
struct Sidebar: View {
  let session: Session
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 1) {
        let decisions = PageRow(
          page: .decisions,
          window: window,
          count: session.notices.waiting(in: window.workspace.id),
        )
        if window.workspace.showsProjects {
          decisions
          ProjectRows(window: window)
        } else {
          SidebarHeading(title: "만드는 일")
          decisions
          PageRow(page: .ideas, window: window)
          PageRow(page: .requests, window: window)
          PageRow(page: .release, window: window)
          SidebarHeading(title: "제품")
          ProductPages(window: window, project: project)
        }
        WorkRows(window: window)
      }
      .padding(.horizontal, 10)
      .padding(.bottom, 10)
    }
    .scrollEdgeEffectStyle(.soft, for: .vertical)
    .safeAreaBar(edge: .top) {
      VStack(spacing: 6) {
        HStack(spacing: 4) {
          WorkspaceMenu(session: session, window: window)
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
        ConnectionNotice(status: session.live.status)
        AccountRow(session: session, window: window)
      }
      .padding(10)
    }
  }
}
