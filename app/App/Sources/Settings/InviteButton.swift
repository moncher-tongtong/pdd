import SwiftUI

/// 들어올 코드를 만들어요. 이미 들어온 사람에게는 나오지 않고, 그 밖에 초대할 수 없는 까닭은 줄에 글로 나와요.
struct InviteButton<Person: ListedPerson>: View {
  let person: Person
  let invite: () -> Void

  var body: some View {
    if person.blocked == nil {
      Button(person.invitedUntil == nil ? "초대하기" : "다시 초대하기", action: invite)
        .help(person.invitedUntil == nil ? "들어올 코드를 만들어요" : "앞서 준 코드는 쓸 수 없게 돼요")
    }
  }
}
