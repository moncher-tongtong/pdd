import PDDApi
import SwiftUI

/// 계정이 없는 사람은 초대하고, 있는 사람은 비밀번호를 다시 정하게 해요.
struct InviteButton: View {
  let member: Member
  let account: PeopleSettings.Account
  let invite: () -> Void

  var body: some View {
    if account.opened {
      Button("\(member.name)의 비밀번호 다시 정하기", systemImage: "key", action: invite)
        .labelStyle(.iconOnly)
        .buttonStyle(.touch(.borderless))
        .tint(.secondary)
        .help("비밀번호를 잊었을 때 다시 정할 코드를 만들어요")
    } else {
      Button(account.invitedUntil == nil ? "초대하기" : "다시 초대하기", action: invite)
        .help(account.invitedUntil == nil ? "이 프로젝트에 들어올 코드를 만들어요" : "앞서 준 코드는 쓸 수 없게 돼요")
    }
  }
}
