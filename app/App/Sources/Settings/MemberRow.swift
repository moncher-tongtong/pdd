import PDDApi
import SwiftUI

/// 팀의 한 사람이에요.
struct MemberRow: View {
  let member: Member
  /// 계정을 만들었는지예요. 아직 서버에 묻지 못했으면 없어요.
  let account: PeopleSettings.Account?
  let team: Team
  let desk: TeamDesk
  let server: URL
  @State private var invite: Invite?
  @State private var isRemoving = false
  @Environment(\.dynamicTypeSize) private var typeSize
  @Fitted private var faceSize = 18

  private var isMe: Bool {
    member.id == team.me
  }

  var body: some View {
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 8))
    let roles = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 24))
    VStack(alignment: .leading, spacing: 8) {
      row {
        HStack(spacing: 8) {
          Avatar(name: member.name)
          VStack(spacing: 0) {
            SavedField(title: "이름", value: member.name) { name in
              await desk.edit(member) { $0.name = name }
            }
            .fontWeight(.medium)
            SavedField(title: "이메일", value: member.email ?? "", isRequired: false) { email in
              await desk.edit(member) { $0.email = email }
            }
            .foregroundStyle(.secondary)
          }
        }
        HStack(spacing: 8) {
          SavingMark(isSaving: desk.isSaving(.member(member.id)))
          if isMe {
            Text("나").foregroundStyle(.secondary)
          } else {
            if let account {
              InviteButton(member: member, account: account) {
                Task { invite = await desk.invite(member) }
              }
            }
            RemoveButton(title: "\(member.name) 지우기") { isRemoving = true }
          }
        }
      }
      roles {
        WrapLayout {
          ForEach(team.roles, id: \.id) { role in
            Button(role.label) { toggle(role) }
              .buttonStyle(.pill(isSelected: member.roles.contains(role.id)))
          }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("\(member.name)의 역할")
        .frame(maxWidth: .infinity, alignment: .leading)
        if let account, let until = account.invitedUntil {
          let day = Text(Date(timeIntervalSince1970: until), format: .dateTime.month().day())
          Text(account.opened ? "비밀번호를 다시 정할 코드 · \(day)까지" : "초대함 · \(day)까지")
            .font(.callout)
            .foregroundStyle(.secondary)
        }
      }
      .padding(.leading, faceSize + 14)
      RefusalLabel(reason: desk.refusals[.member(member.id)]).padding(.leading, faceSize + 14)
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
    .sheet(item: $invite) { InviteSheet(
      invite: $0,
      name: member.name,
      isReset: account?.opened == true,
      server: server,
    ) }
    .confirmationDialog(
      "\(member.name) 님을 팀에서 지울까요?",
      isPresented: $isRemoving,
      titleVisibility: .visible,
    ) {
      Button("지우기", role: .destructive) { Task { await desk.remove(member) } }
    } message: {
      Text("로그인이 바로 풀리고 다시 들어올 수 없어요. 그동안 적은 것은 ‘나간 사람’의 것으로 남고, 혼자 맡던 일은 내가 이어받아요.")
    }
  }

  private func toggle(_ role: Role) {
    Task {
      await desk.edit(member) { member in
        if let index = member.roles.firstIndex(of: role.id) {
          member.roles.remove(at: index)
        } else {
          member.roles.append(role.id)
        }
      }
    }
  }
}
