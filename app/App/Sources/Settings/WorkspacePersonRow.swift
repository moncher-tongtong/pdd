import PDDServerApi
import SwiftUI

/// 워크스페이스의 한 사람이에요. 관리자로 올리거나 내리고, 손님을 구성원으로 올려요.
struct WorkspacePersonRow: View {
  let person: WorkspacePerson
  let workspace: Workspace
  let desk: WorkspaceDesk
  @State private var isRemoving = false
  @Narrow private var isNarrow

  private var canMove: Bool {
    workspace.locked == nil && person.kept == nil
  }

  var body: some View {
    let seat = isNarrow
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 6))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 10))
    PersonRow(
      person: person,
      isMe: person.id == workspace.me,
      isGuest: false,
      isLocked: workspace.locked != nil,
      isSaving: desk.errands.isRunning(.person(person.id)),
      refusal: desk.errands.refusals[.person(person.id)],
      invite: { Task { await desk.invite(person) } },
    ) {
      seat {
        if canMove {
          rankMenu
        } else {
          Text(person.rank.value1.label).font(.callout)
        }
        if !person.projects.isEmpty {
          Text(person.projects.joined(separator: ", "))
            .font(.callout)
            .foregroundStyle(.secondary)
        }
      }
    } removal: {
      RemoveButton(title: "\(person.name) 내보내기") { isRemoving = true }.disabled(!canMove)
    }
    .personRemovalDialog(
      "\(person.name) 님을 워크스페이스에서 내보낼까요?",
      losing: "이 워크스페이스와 그 안의 모든 프로젝트에서 나가게 돼요.",
      isPresented: $isRemoving,
    ) { Task { await desk.remove(person) } }
  }

  private var rankMenu: some View {
    PillMenu(title: person.rank.value1.label) {
      switch person.rank.value1 {
      case .manager: Button("구성원으로 바꾸기") { regrade(manages: false) }
      case .member: Button("관리자로 바꾸기") { regrade(manages: true) }
      case .guest: Button("구성원으로 바꾸기") { regrade(manages: false) }
      }
    }
  }

  private func regrade(manages: Bool) {
    Task { await desk.regrade(person, manages: manages) }
  }
}
