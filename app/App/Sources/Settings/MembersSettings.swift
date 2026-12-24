import PDDServerApi
import SwiftUI

/// 워크스페이스의 구성원과, 프로젝트에만 초대한 손님이에요.
struct MembersSettings: View {
  let workspace: Workspace
  @Bindable var desk: WorkspaceDesk
  let server: URL

  var body: some View {
    SettingsHead(
      guide: "구성원은 모두에게 연 프로젝트를 보고 스스로 들어가요. 손님은 초대받은 프로젝트만 봐요.",
      verb: "사람 더하기…",
    ) { desk.sheet = .adding }
      .disabled(workspace.locked != nil)
      .sheet(item: $desk.sheet) { sheet in
        switch sheet {
        case .adding: NewPersonForm(desk: desk)
        case .invited(let invitation): InviteSheet(invitation: invitation, server: server)
        }
      }
    SettingsCard {
      ForEach(workspace.people, id: \.id) { person in
        WorkspacePersonRow(person: person, workspace: workspace, desk: desk)
      }
    }
  }
}
