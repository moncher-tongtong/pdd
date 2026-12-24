import AuthenticationServices
import SwiftUI

/// 이 서버를 쓰려면 GitHub으로 로그인해요. 초대 코드는 로그인한 뒤에 넣어요.
struct SignInForm: View {
  let session: Session
  @Environment(\.webAuthenticationSession) private var browser

  private var isBusy: Bool {
    session.errand.running == .signIn
  }

  var body: some View {
    CenteredForm(width: 340, spacing: 20) {
      VStack(alignment: .leading, spacing: 6) {
        Text("로그인").font(.title.weight(.semibold))
        Text("처음이어도 GitHub 계정만 있으면 돼요. 받은 초대 코드는 로그인한 뒤에 넣어요.")
          .foregroundStyle(.secondary)
      }
      RefusalLabel(reason: session.errand.refusal(of: .signIn))
      Button(action: signIn) {
        BusyLabel(title: "GitHub으로 로그인", isBusy: isBusy).padding(.horizontal, 10)
      }
      .buttonStyle(.prominent)
      .controlSize(.large)
      .keyboardShortcut(.defaultAction)
      .disabled(isBusy)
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
