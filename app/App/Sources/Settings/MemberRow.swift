import PDDApi
import SwiftUI

/// 프로젝트의 한 사람이에요. 관리자인지와 맡은 역할은 누르면 바뀌고, 내 줄에서는 나가요.
struct MemberRow: View {
  let person: TeamPerson
  let team: Team
  let desk: TeamDesk
  let session: Session
  @State private var isRemoving = false
  @State private var isSteppingDown = false
  @Environment(\.openedPlace) private var place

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
        Button {
          if isMe, person.manages {
            isSteppingDown = true
          } else {
            edit { $0.manages.toggle() }
          }
        } label: {
          Label("관리자", systemImage: "person.badge.key").imageScale(.small)
        }
        .buttonStyle(.pill(isSelected: person.manages))
        .disabled(person.kept != nil)
        ForEach(team.roles, id: \.id) { role in
          Button(role.label) { edit { $0.toggle(role.id) } }
            .buttonStyle(.pill(isSelected: person.roles.contains(role.id)))
        }
      }
      .disabled(isLocked)
      .accessibilityElement(children: .contain)
      .accessibilityLabel("\(person.name) 님이 맡은 것")
      .confirmationDialog(
        "관리자에서 내려올까요?",
        isPresented: $isSteppingDown,
        titleVisibility: .visible,
      ) {
        Button("내려오기", role: .destructive) { edit { $0.manages = false } }
      } message: {
        Text("사람과 역할, 누가 결정하는지를 바꿀 수 없게 돼요. 여기서 스스로 되돌리지는 못해요.")
      }
    } removal: {
      if isMe {
        Button("나가기") { isRemoving = true }.disabled(person.kept != nil)
      } else {
        RemoveButton(title: "\(person.name) 빼기") { isRemoving = true }
          .disabled(isLocked || person.kept != nil)
      }
    }
    .confirmationDialog(
      isMe ? "이 프로젝트에서 나갈까요?" : "\(person.name) 님을 이 프로젝트에서 뺄까요?",
      isPresented: $isRemoving,
      titleVisibility: .visible,
    ) {
      Button(isMe ? "나가기" : "빼기", role: .destructive) {
        Task {
          if isMe {
            await leave()
          } else {
            await desk.remove(person)
          }
        }
      }
    } message: {
      Text(
        "이 프로젝트를 바로 볼 수 없게 돼요. 모두에게 연 프로젝트면 구성원은 스스로 다시 들어올 수 있어요. 다른 프로젝트에는 그대로 있어요. 그동안 적은 것은 ‘나간 사람’의 것으로 남고, 혼자 맡던 일은 프로젝트의 관리자가 이어받아요."
      )
    }
  }

  private func edit(_ change: @escaping (inout Seat) -> Void) {
    Task { await desk.edit(person, change) }
  }

  /// 목록을 먼저 다시 받아야 나온 프로젝트가 목록에 남아 있지 않아요.
  private func leave() async {
    if await desk.leave(as: person.id) {
      await session.directory.refresh()
      place.wrappedValue?.project = nil
    }
  }
}
