import PDDServerApi
import SwiftUI

/// 내 계정이에요. 들어간 프로젝트가 모두 같은 이름을 써요.
struct AccountSettings: View {
  let session: Session
  @State private var isIntroducing = false

  var body: some View {
    if let me = session.me {
      SettingsCard {
        SettingsRow(title: me.name, guide: "들어간 모든 프로젝트에서 이 이름으로 보여요.") {
          Button("바꾸기") { isIntroducing = true }
            .sheet(isPresented: $isIntroducing) { PersonForm(session: session) }
        }
        SettingsRow(title: "로그인", guide: "GitHub의 \(me.login) 계정으로 로그인돼 있어요.") {
          Button { Task { await session.signOut() } } label: {
            BusyLabel(title: "로그아웃", isBusy: session.errand.running == .signOut)
          }
        }
      }
    }
  }
}
