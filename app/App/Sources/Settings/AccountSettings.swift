import PDDServerApi
import SwiftUI

/// 내 계정이에요. 서버마다 하나라서, 들어간 프로젝트가 모두 같은 이름을 써요.
struct AccountSettings: View {
  let session: Session
  @State private var isIntroducing = false
  @State private var isChangingPassword = false

  var body: some View {
    if let visit = session.visit, let name = visit.name, let email = visit.email {
      SettingsCard {
        SettingsRow(title: name, guide: email) {
          Button("바꾸기") { isIntroducing = true }
            .sheet(isPresented: $isIntroducing) { PersonForm(session: session) }
        }
        SettingsRow(title: "비밀번호", guide: "바꾸면 다른 곳의 로그인은 모두 풀려요.") {
          Button("바꾸기") { isChangingPassword = true }
            .sheet(isPresented: $isChangingPassword) { PasswordForm(session: session) }
        }
        SettingsRow(title: "로그인", guide: "\(visit.server)에 로그인해 있어요.") {
          Button { Task { await session.signOut() } } label: {
            BusyLabel(title: "로그아웃", isBusy: session.errand.running == .signOut)
          }
        }
      }
    } else {
      SettingsCard {
        SettingsRow(title: "아직 계정이 없어요", guide: "계정을 만들면 다른 사람을 초대할 수 있어요.") {
          Button("계정 만들기") { session.postponesAccount = false }
        }
      }
    }
  }
}
