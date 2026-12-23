import PDDApi
import SwiftUI

/// 내 계정이에요. 비밀번호를 바꾸고 로그아웃해요.
struct AccountSettings: View {
  let session: Session
  @State private var isChangingPassword = false

  var body: some View {
    if let visit = session.visit, let name = visit.name, let email = visit.email {
      SettingsCard(title: "계정") {
        SettingsRow(title: name, guide: email) {
          Button { Task { await session.signOut() } } label: {
            BusyLabel(title: "로그아웃", isBusy: session.errand.running == .signOut)
          }
        }
        SettingsRow(title: "비밀번호", guide: "바꾸면 다른 곳의 로그인은 모두 풀려요.") {
          Button("바꾸기") { isChangingPassword = true }
        }
      }
      .sheet(isPresented: $isChangingPassword) { PasswordForm(session: session) }
    } else {
      SettingsCard(title: "계정") {
        SettingsRow(title: "아직 계정이 없어요", guide: "계정을 만들면 다른 사람을 초대할 수 있어요.") {
          Button("계정 만들기") { session.postponesAccount = false }
        }
      }
    }
  }
}
