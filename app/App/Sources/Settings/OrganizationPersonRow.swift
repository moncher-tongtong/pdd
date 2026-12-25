import PDDServerApi
import SwiftUI

/// 조직의 한 사람이에요. 관리자인지와 맡은 역할은 누르면 바뀌고, 들어간 워크스페이스마다 무엇인지와 들어간 프로젝트를 보여 줘요. 내 줄에서는 나가요.
struct OrganizationPersonRow: View {
  let person: OrganizationPerson
  let roles: [OrganizationRole]
  let isMe: Bool
  let desk: OrganizationDesk
  @State private var isRemoving = false
  private let leave: PlaceLeaver = .init()

  private var losses: String {
    let always = "이 조직의 모든 워크스페이스와 프로젝트에서 나가게 돼요."
    return person.opened
      ? "\(always) 다시 초대받기 전에는 이 조직을 볼 수 없어요."
      : "\(always) 보내 둔 초대 코드도 쓸 수 없게 돼요."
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
      VStack(alignment: .leading, spacing: 8) {
        WrapLayout {
          ManagerToggle(
            isOn: person.manages,
            isMe: isMe,
            isKept: person.kept != nil,
            question: "조직의 관리자를 그만둘까요?",
            losses: "조직의 이름과 사람을 바꾸거나 워크스페이스를 만들 수 없게 돼요.",
          ) { Task { await desk.regrade(person, manages: !person.manages) } }
          ForEach(roles, id: \.id) { role in
            Button(role.label) { Task { await desk.toggle(role, of: person) } }
              .buttonStyle(.pill(isSelected: person.roles.contains(role.id)))
          }
        }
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
      }
      .accessibilityElement(children: .contain)
      .accessibilityLabel("\(person.name) 님이 맡은 역할")
    } removal: {
      Group {
        if isMe {
          Button("나가기") { isRemoving = true }
        } else {
          RemoveButton(title: "\(person.name) 내보내기") { isRemoving = true }
        }
      }
      .disabled(person.kept != nil)
    }
    .personRemovalDialog(
      isMe ? "이 조직에서 나갈까요?" : "\(person.name) 님을 이 조직에서 내보낼까요?",
      verb: isMe ? "나가기" : "내보내기",
      losing: losses,
      isPresented: $isRemoving,
    ) {
      Task {
        if isMe {
          await leave(desk.session) { await desk.remove(person) }
        } else {
          await desk.remove(person)
        }
      }
    }
  }
}
