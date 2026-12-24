import PDDServerApi
import SwiftUI

/// 보고 있는 워크스페이스의 이름이에요. 누르면 다른 워크스페이스를 열거나, 둘러보거나 초대받아서 들어가요.
struct WorkspaceMenu: View {
  let session: Session
  let window: WindowDesk
  #if os(macOS)
  @State private var isChoosingFolder = false
  @State private var folder: Errand<URL> = .init()
  @Environment(\.openedPlace) private var place
  #endif
  private let openWorkspace: WorkspaceOpener = .init()
  private let open: ProjectOpener = .init()

  var body: some View {
    Menu {
      ForEach(openWorkspace.known) { server in
        Section(server.organization ?? server.name) {
          ForEach(server.workspaces) { workspace in
            let isCurrent = workspace.id == window.workspace.id
            let waiting = server.session.notices.waiting(in: workspace.id)
            Button { openWorkspace(workspace, on: server, from: window) } label: {
              Label(workspace.title, systemImage: isCurrent ? "checkmark" : "square.stack")
              if !isCurrent, waiting > 0 {
                Text("결정할 일 \(waiting)개")
              }
            }
          }
        }
      }
      Divider()
      if window.workspace.browsable {
        Button("프로젝트 둘러보기…") { window.placeSheet = .browser }
      }
      #if os(macOS)
      Button("폴더 열기…") { isChoosingFolder = true }.disabled(folder.running != nil)
      #endif
      if let newWorkspace = session.directory.value?.newWorkspace?.value1 {
        Button("워크스페이스 만들기…") { window.placeSheet = .newWorkspace(newWorkspace) }
      }
      if session.visit?.name != nil {
        Button("초대 코드 넣기…") { window.placeSheet = .inviteCode }
      }
      Button("다른 서버 열기…") { open(nil) }
    } label: {
      HStack(spacing: 6) {
        Text(window.title).font(.headline).lineLimit(1)
        #if os(macOS)
        if folder.running != nil {
          ProgressView().controlSize(.small).accessibilityLabel("폴더를 열고 있어요")
        }
        #endif
        Image(systemName: "chevron.down")
          .font(.caption2.weight(.semibold))
          .foregroundStyle(.tertiary)
          .accessibilityHidden(true)
        Spacer(minLength: 0)
      }
    }
    .menuStyle(.button)
    .menuIndicator(.hidden)
    .buttonStyle(.quietRow(isSelected: false))
    #if os(macOS)
    .folderImporter(
      isPresented: $isChoosingFolder,
      // 다른 서버를 보는 창이면, 폴더를 맡을 이 Mac의 서버는 그 워크스페이스를 몰라요.
      workspace: place.wrappedValue?.server == .thisMac ? window.workspace.id : nil,
      errand: folder,
    ) { open($0, from: window) }
    .alert(
      "폴더를 열지 못했어요",
      isPresented: Binding { folder.refusal != nil } set: { _ in folder.dismissRefusal() },
    ) {
      Button("확인") {}
    } message: {
      Text(folder.refusal ?? "")
    }
    #endif
  }
}
