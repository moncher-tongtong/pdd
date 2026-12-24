import SwiftUI

/// 방금 만든 초대 코드예요. 서버가 다시 보여 주지 않아서 여기서 옮겨 가야 해요.
struct InviteSheet: View {
  let invitation: Invitation
  @Environment(\.dismiss) private var dismiss

  private var until: Date {
    Date(timeIntervalSince1970: invitation.expiresAt)
  }

  private var guide: String {
    if invitation.isReset {
      "로그인 화면의 ‘초대 코드가 있어요’에서 코드와 새 비밀번호를 적으면 돼요."
    } else {
      "앱의 로그인 화면에서 ‘초대 코드가 있어요’를 눌러 코드를 적으면 돼요. 이미 로그인했으면 왼쪽 위 메뉴나 프로젝트를 고르는 화면의 ‘초대 코드 넣기’에 적어요."
    }
  }

  var body: some View {
    SheetForm(width: 440, padding: 24, spacing: 18) {
      VStack(alignment: .leading, spacing: 6) {
        Text(invitation.isReset ? "\(invitation.name) 님의 비밀번호 다시 정하기" : "\(invitation.name) 님 초대하기")
          .font(.title2.weight(.semibold))
        Text(
          "이 코드는 지금만 보여요. \(until, format: .dateTime.month().day().hour().minute())까지 한 번 쓸 수 있어요."
        )
        .foregroundStyle(.secondary)
      }
      HStack {
        Text(invitation.code).font(.title2.monospaced()).textSelection(.enabled)
        Spacer()
        CopyButton(text: invitation.code)
      }
      .padding(14)
      .raisedBox(edge: Theme.edge)
      VStack(alignment: .leading, spacing: 6) {
        Text("\(invitation.name) 님에게 이 코드를 보내요.")
        Text(guide).foregroundStyle(.secondary)
      }
      .fixedSize(horizontal: false, vertical: true)
    } actions: {
      HStack {
        Spacer()
        Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction)
      }
    }
  }
}
