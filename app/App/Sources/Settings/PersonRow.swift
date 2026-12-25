import SwiftUI

/// 사람 한 명의 줄이에요. 이름 아래에 맡은 것과 초대한 상태를, 오른쪽 끝에 초대하고 빼는 버튼을 놓아요.
struct PersonRow<Person: ListedPerson, Details: View, Removal: View>: View {
  let person: Person
  let isMe: Bool
  /// 워크스페이스에는 없고 초대받은 프로젝트만 보는 사람이에요.
  let isGuest: Bool
  /// 내가 이 목록을 바꿀 수 없는지예요. 까닭은 목록 위에 한 번만 나와서, 줄마다 할 수 없는 까닭을 또 적지 않아요.
  let isLocked: Bool
  let isSaving: Bool
  let refusal: String?
  let invite: () -> Void
  /// 무엇을 맡고 있는지예요.
  @ContentBuilder let details: Details
  @ContentBuilder let removal: Removal
  @Environment(\.dynamicTypeSize) private var typeSize
  @Narrow private var isNarrow
  @Fitted private var faceSize = 18

  var body: some View {
    let head = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 8))
    let line = isNarrow
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 24))
    VStack(alignment: .leading, spacing: 8) {
      head {
        HStack(spacing: 8) {
          Avatar(name: person.name)
          VStack(alignment: .leading, spacing: 0) {
            NameRow {
              Text(person.name).fontWeight(.medium)
              if isMe {
                Text("나").foregroundStyle(.secondary)
              }
              if isGuest {
                Text("게스트").foregroundStyle(.secondary)
              }
            }
            if let login = person.login {
              Text(login).foregroundStyle(.secondary)
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        HStack(spacing: 8) {
          SavingMark(isSaving: isSaving)
          if !isMe {
            InviteButton(person: person, invite: invite).disabled(isLocked)
          }
          removal
        }
      }
      VStack(alignment: .leading, spacing: 8) {
        line {
          details.frame(maxWidth: .infinity, alignment: .leading)
          if let until = person.invitedUntil {
            let day = Text(Date(timeIntervalSince1970: until), format: .dateTime.month().day())
            Text("초대함 · \(day)까지 유효")
              .font(.callout)
              .foregroundStyle(.secondary)
          }
        }
        Group {
          if person.suspended == true {
            Text("서비스 운영자가 이용을 정지해서 로그인하지 못해요.")
          }
          if !isLocked, !isMe, !person.opened, let blocked = person.blocked {
            Text(blocked)
          }
          if !isLocked, let kept = person.kept {
            Text(kept)
          }
        }
        .font(.callout)
        .foregroundStyle(.secondary)
        RefusalLabel(reason: refusal)
      }
      .padding(.leading, faceSize + 14)
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }
}
