import PDDServerApi
import SwiftUI

/// 워크스페이스의 구성원과, 프로젝트에만 초대한 손님이에요.
struct MembersSettings: View {
  let workspace: Workspace
  @Bindable var desk: WorkspaceDesk

  var body: some View {
    SettingsHead(
      guide: "구성원은 워크스페이스에 공개한 프로젝트를 보고 초대 없이 들어갈 수 있어요. 게스트는 초대받은 프로젝트만 볼 수 있어요.",
      verb: "사람 추가하기…",
    ) { desk.sheet = .adding }
      .disabled(workspace.locked != nil)
      .sheet(item: $desk.sheet) { sheet in
        switch sheet {
        case .adding: NewPersonForm(desk: desk)
        case .invited(let invitation): InviteSheet(invitation: invitation)
        }
      }
    SettingsCard {
      ForEach(workspace.people, id: \.id) { person in
        WorkspacePersonRow(person: person, workspace: workspace, desk: desk)
      }
    }
  }
}
