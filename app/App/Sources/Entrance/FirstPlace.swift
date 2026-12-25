import PDDServerApi
import SwiftUI

/// 로그인했지만 아직 들어간 곳이 없는 사람이 봐요. 조직을 만들거나 초대 코드를 넣어요.
struct FirstPlace: View {
  let session: Session
  @Binding var sheet: EntrySheet?

  var body: some View {
    EntranceForm(
      title: "어디서 시작할까요?",
      guide: "조직을 새로 만들거나 받은 초대 코드를 입력해 주세요.",
      width: 300,
    ) {
      VStack(spacing: 10) {
        Button { sheet = .newOrganization } label: {
          Text("조직 만들기").frame(maxWidth: .infinity)
        }
        .buttonStyle(.prominent)
        .keyboardShortcut(.defaultAction)
        Button { sheet = .inviteCode } label: {
          Text("초대 코드 입력").frame(maxWidth: .infinity)
        }
        .buttonStyle(.bordered)
        if let me = session.me {
          Button { Task { await session.signOut() } } label: {
            Text("\(me.name) 계정에서 로그아웃").foregroundStyle(.secondary)
          }
          .buttonStyle(.touch(.borderless))
          .controlSize(.regular)
          .padding(.top, 10)
        }
        RefusalLabel(reason: session.errand.refusal(of: .signOut))
      }
      .controlSize(.large)
    }
  }
}
