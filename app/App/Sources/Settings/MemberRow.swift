import PDDApi
import SwiftUI

/// 프로젝트의 한 사람이에요. 관리자인지와 맡은 역할은 누르면 바뀌고, 내 줄에서는 나가요.
struct MemberRow: View {
  let person: TeamPerson
  let team: Team
  let desk: TeamDesk
  let session: Session
  @State private var isRemoving = false
  private let leave: PlaceLeaver = .init()

  /// 조직이 정하는 역할은 여기서 맡길 수 없어서, 이미 맡은 사람에게만 보여요.
  private var roles: [Role] {
    team.roles.filter { !$0.byOrganization || person.roles.contains($0.id) }
  }

  private var isMe: Bool {
    person.id == team.me
  }

  var body: some View {
    let isLocked = team.locked != nil
    PersonRow(
      person: person,
      isMe: isMe,
      isGuest: person.guest,
      isLocked: isLocked,
      isSaving: desk.errands.isRunning(.member(person.id)),
      refusal: desk.errands.refusals[.member(person.id)],
      invite: { Task { await desk.invite(person) } },
    ) {
      WrapLayout {
        ManagerToggle(
          isOn: person.manages,
          isMe: isMe,
          isKept: person.kept != nil,
          question: "관리자를 그만둘까요?",
          losses: "사람과 역할, 누가 결정하는지를 바꿀 수 없게 돼요.",
        ) { edit { $0.manages.toggle() } }
        ForEach(roles, id: \.id) { role in
          Button(role.label) { edit { $0.toggle(role.id) } }
            .buttonStyle(.pill(isSelected: person.roles.contains(role.id)))
            .disabled(role.byOrganization)
        }
      }
      .disabled(isLocked)
      .accessibilityElement(children: .contain)
      .accessibilityLabel("\(person.name) 님이 맡은 역할")
    } removal: {
      if isMe {
        Button("나가기") { isRemoving = true }.disabled(person.kept != nil)
      } else {
        RemoveButton(title: "\(person.name) 내보내기") { isRemoving = true }
          .disabled(isLocked || person.kept != nil)
      }
    }
    .confirmationDialog(
      isMe ? "이 프로젝트에서 나갈까요?" : "\(person.name) 님을 이 프로젝트에서 내보낼까요?",
      isPresented: $isRemoving,
      titleVisibility: .visible,
    ) {
      Button(isMe ? "나가기" : "내보내기", role: .destructive) {
        Task {
          if isMe {
            await leave(session) { await desk.leave(as: person.id) }
          } else {
            await desk.remove(person)
          }
        }
      }
    } message: {
      Text(
        "이 프로젝트를 즉시 볼 수 없게 돼요. 워크스페이스에 공개한 프로젝트면 구성원은 초대 없이 다시 들어올 수 있어요. 다른 프로젝트에는 그대로 있어요. 그동안 쓴 글은 ‘나간 사람’이라는 이름으로 남고 혼자 맡던 일은 프로젝트의 관리자가 넘겨받아요."
      )
    }
  }

  private func edit(_ change: @escaping (inout Seat) -> Void) {
    Task { await desk.edit(person, change) }
  }
}
