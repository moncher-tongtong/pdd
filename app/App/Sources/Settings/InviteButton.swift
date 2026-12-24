import SwiftUI

/// 계정이 없는 사람은 초대하고, 있는 사람은 비밀번호를 다시 정하게 해요. 초대할 수 없는 까닭은 줄에 글로 나와서 버튼만 빼요.
struct InviteButton<Person: ListedPerson>: View {
  let person: Person
  let invite: () -> Void

  private var resetTitle: String {
    "\(person.name) 님의 비밀번호 다시 정하기"
  }

  var body: some View {
    if person.opened {
      if let blocked = person.blocked {
        ReasonButton(title: resetTitle, symbol: "key.slash", reason: blocked)
      } else {
        Button(resetTitle, systemImage: "key", action: invite)
          .labelStyle(.iconOnly)
          .buttonStyle(.touch(.borderless))
          .tint(.secondary)
          .help("비밀번호를 잊었을 때 다시 정할 코드를 만들어요")
      }
    } else if person.blocked == nil {
      Button(person.invitedUntil == nil ? "초대하기" : "다시 초대하기", action: invite)
        .help(person.invitedUntil == nil ? "들어올 코드를 만들어요" : "앞서 준 코드는 쓸 수 없게 돼요")
    }
  }
}
