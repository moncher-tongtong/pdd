import PDDServerApi
import SwiftUI

/// 조직의 한 사람이에요. 들어간 워크스페이스마다 무엇인지와 들어간 프로젝트를 보여 줘요.
struct OrganizationPersonRow: View {
  let person: OrganizationPerson
  let isMe: Bool
  let desk: OrganizationDesk
  @State private var isRemoving = false

  /// 내보내면 잃는 것이에요. 초대만 받은 사람에게는 남을 계정이 없어요.
  private var losses: String {
    let always = "모든 워크스페이스와 프로젝트에서 빠지고, 보내 둔 초대 코드도 쓸 수 없게 돼요."
    return person.opened
      ? "\(always) 계정은 남아서 로그인은 되지만, 다시 초대하기 전에는 아무것도 볼 수 없어요."
      : always
  }

  var body: some View {
    PersonRow(
      person: person,
      isMe: isMe,
      isGuest: false,
      isLocked: false,
      isSaving: desk.errands.isRunning(.person(person.id)),
      refusal: desk.errands.refusals[.person(person.id)],
      invite: { Task { await desk.invite(person) } },
    ) {
      VStack(alignment: .leading, spacing: 6) {
        ForEach(person.workspaces, id: \.id) { seat in
          VStack(alignment: .leading, spacing: 1) {
            Text("\(seat.title) · \(seat.rank.value1.label)")
            if !seat.projects.isEmpty {
              Text(seat.projects.joined(separator: ", ")).foregroundStyle(.secondary)
            }
          }
        }
      }
      .font(.callout)
    } removal: {
      RemoveButton(title: "\(person.name) 내보내기") { isRemoving = true }
        .disabled(person.kept != nil)
    }
    .personRemovalDialog(
      "\(person.name) 님을 이 서버의 모든 곳에서 내보낼까요?",
      losing: losses,
      isPresented: $isRemoving,
    ) { Task { await desk.remove(person) } }
  }
}
