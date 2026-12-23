public import PDDApi
import AppKit
import SwiftUI

/// 방금 만든 초대 코드예요. 서버가 다시 보여 주지 않아서 여기서 옮겨 가야 해요.
struct InviteSheet: View {
  let invite: Invite
  let name: String
  /// 이미 계정이 있어서 비밀번호만 다시 정하는지예요.
  let isReset: Bool
  @State private var isCopied = false
  @Environment(\.dismiss) private var dismiss

  private var until: Date {
    Date(timeIntervalSince1970: invite.expiresAt)
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 18) {
      VStack(alignment: .leading, spacing: 6) {
        Text(isReset ? "\(name) 님의 비밀번호 다시 정하기" : "\(name) 님 초대하기")
          .font(.title2.weight(.semibold))
        Text(
          "이 코드는 지금만 보여요. \(until, format: .dateTime.month().day().hour().minute())까지 한 번 쓸 수 있어요."
        )
        .foregroundStyle(.secondary)
      }
      HStack {
        Text(invite.code).font(.title2.monospaced()).textSelection(.enabled)
        Spacer()
        Button(
          isCopied ? "복사했어요" : "복사",
          systemImage: isCopied ? "checkmark" : "doc.on.doc",
          action: copy,
        )
      }
      .padding(14)
      .background(Theme.raised, in: .rect(cornerRadius: 10))
      .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.edge) }
      VStack(alignment: .leading, spacing: 6) {
        Text(isReset ? "\(name) 님에게 이 코드를 보내요." : "\(name) 님에게 이 코드와 서버 주소를 보내요.")
        Text(
          isReset
            ? "로그인 화면의 ‘초대 코드가 있어요’에서 코드와 새 비밀번호를 적으면 돼요."
            : "앱에서 ‘서버에 연결’로 주소를 열고, 로그인 화면의 ‘초대 코드가 있어요’에 코드를 적으면 돼요."
        )
        .foregroundStyle(.secondary)
      }
      .fixedSize(horizontal: false, vertical: true)
      HStack {
        Spacer()
        Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction)
      }
    }
    .padding(24)
    .frame(width: 440)
  }

  private func copy() {
    NSPasteboard.general.clearContents()
    NSPasteboard.general.setString(invite.code, forType: .string)
    isCopied = true
  }
}

extension Components.Schemas.InviteDto: @retroactive Identifiable {
  public var id: String {
    code
  }
}
