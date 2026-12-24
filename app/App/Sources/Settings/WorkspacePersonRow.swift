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
    .confirmationDialog(
      "\(person.name) 님을 워크스페이스에서 내보낼까요?",
      isPresented: $isRemoving,
      titleVisibility: .visible,
    ) {
      Button("내보내기", role: .destructive) { Task { await desk.remove(person) } }
    } message: {
      Text(
        "이 워크스페이스와 그 안의 모든 프로젝트에서 빠져요. 그동안 적은 것은 ‘나간 사람’의 것으로 남고, 혼자 맡던 일은 프로젝트의 관리자가 이어받아요. 관리자가 없어진 프로젝트는 ‘프로젝트 둘러보기’에서 관리자로 들어가 이어받아요."
      )
    }
  }

  private var rankMenu: some View {
    Menu {
      switch person.rank.value1 {
      case .manager: Button("구성원으로 내리기") { regrade(manages: false) }
      case .member: Button("관리자로 올리기") { regrade(manages: true) }
      case .guest: Button("구성원으로 올리기") { regrade(manages: false) }
      }
    } label: {
      HStack(spacing: 5) {
        Text(person.rank.value1.label)
        Image(systemName: "chevron.down")
          .font(.caption2.weight(.semibold))
          .foregroundStyle(.tertiary)
          .accessibilityHidden(true)
      }
    }
    .menuStyle(.button)
    .menuIndicator(.hidden)
    .buttonStyle(.pill(isSelected: false))
    .fixedSize()
  }

  private func regrade(manages: Bool) {
    Task { await desk.regrade(person, manages: manages) }
  }
}

extension Components.Schemas.Rank {
  fileprivate var label: String {
    switch self {
    case .manager: "관리자"
    case .member: "구성원"
    case .guest: "손님"
    }
  }
}
