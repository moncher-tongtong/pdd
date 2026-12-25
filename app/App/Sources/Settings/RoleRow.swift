import PDDApi
import SwiftUI

/// 팀에서 부르는 역할 하나예요.
struct RoleRow: View {
  let role: Role
  let desk: TeamDesk
  @State private var isRemoving = false

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        if role.byOrganization {
          Text(role.label).fontWeight(.medium).frame(maxWidth: .infinity, alignment: .leading)
          AvatarStack(names: role.holders)
        } else {
          SavedField(title: "역할 이름", value: role.label) { await desk.rename(role, to: $0) }
            .fontWeight(.medium)
            .padding(.leading, -6)
          SavingMark(isSaving: desk.errands.isRunning(.role(role.id)))
          AvatarStack(names: role.holders)
          RemoveButton(title: "\(role.label) 지우기") { isRemoving = true }
        }
      }
      RefusalLabel(reason: desk.errands.refusals[.role(role.id)])
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 10)
    .confirmationDialog(
      "\(role.label) 역할을 지울까요?",
      isPresented: $isRemoving,
      titleVisibility: .visible,
    ) {
      Button("지우기", role: .destructive) { Task { await desk.remove(role) } }
    } message: {
      Text(
        role.holders.isEmpty
          ? "맡은 사람이 없어요."
          : "맡은 사람의 역할도 해제돼요: \(role.holders.joined(separator: ", "))"
      )
    }
  }
}
