import SwiftUI

struct PasswordForm: View {
  let session: Session
  @State private var current = ""
  @State private var next = ""
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    session.errand.running == .changePassword
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("비밀번호 바꾸기").font(.title2.weight(.semibold))
      VStack(spacing: 10) {
        SecureField("지금 비밀번호", text: $current).textContentType(.password).fieldBox()
        SecureField("새 비밀번호", text: $next).textContentType(.newPassword).fieldBox()
      }
      .textFieldStyle(.plain)
      RefusalLabel(reason: session.errand.refusal)
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button(action: change) { BusyLabel(title: "바꾸기", isBusy: isBusy) }
          .buttonStyle(.borderedProminent)
          .keyboardShortcut(.defaultAction)
          .disabled(current.isEmpty || next.isEmpty || isBusy)
      }
    }
    .padding(24)
    .frame(width: 380)
    .interactiveDismissDisabled(isBusy)
    .onAppear { session.errand.dismissRefusal() }
  }

  private func change() {
    Task {
      if await session.changePassword(from: current, to: next) {
        dismiss()
      }
    }
  }
}
