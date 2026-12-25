import AuthenticationServices
import SwiftUI

/// GitHub으로 로그인해요. 앱을 처음 켜면 맨 먼저 보여요.
struct SignInForm: View {
  let session: Session
  @Environment(\.webAuthenticationSession) private var browser

  private var isBusy: Bool {
    session.errand.running == .signIn
  }

  var body: some View {
    EntranceForm(title: "시작하기", guide: "초대 코드를 받았으면 로그인한 뒤에 입력해 주세요.", width: 300) {
      VStack(spacing: 14) {
        Button(action: signIn) {
          BusyLabel(title: "GitHub으로 로그인", isBusy: isBusy).frame(maxWidth: .infinity)
        }
        .buttonStyle(.prominent)
        .controlSize(.large)
        .keyboardShortcut(.defaultAction)
        .disabled(isBusy)
        RefusalLabel(reason: session.errand.refusal(of: .signIn))
      }
    }
  }

  private func signIn() {
    Task { await session.signIn(through: browse) }
  }

  private func browse(_ start: URL) async throws -> URL {
    try await browser.authenticate(
      using: start,
      callback: .customScheme(SignIn.scheme),
      additionalHeaderFields: [:],
    )
  }
}
