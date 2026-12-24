import PDDServerApi
import SwiftUI

/// 내 이름과 이메일을 바꿔요.
struct PersonForm: View {
  let session: Session
  @State private var name: String
  @State private var email: String
  @Environment(\.dismiss) private var dismiss

  init(session: Session) {
    self.session = session
    _name = State(initialValue: session.visit?.name ?? "")
    _email = State(initialValue: session.visit?.email ?? "")
  }

  private var isBusy: Bool {
    session.errand.running == .introduce
  }

  var body: some View {
    SheetForm(width: 380, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("이름과 이메일 바꾸기").font(.title2.weight(.semibold))
        Text("들어간 프로젝트에 모두 바뀌어 보이고, 다음부터 새 이메일로 로그인해요.")
          .foregroundStyle(.secondary)
      }
      VStack(spacing: 10) {
        TextField("이름", text: $name).textContentType(.name).fieldBox()
        TextField("이메일", text: $email)
          .textContentType(.username)
          .field(for: .email)
          .fieldBox()
      }
      .textFieldStyle(.plain)
      RefusalLabel(reason: session.errand.refusal)
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button(action: change) { BusyLabel(title: "바꾸기", isBusy: isBusy) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(name.isBlank || email.isBlank || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .onAppear { session.errand.dismissRefusal() }
  }

  private func change() {
    Task {
      if await session.introduce(name: name, email: email) {
        dismiss()
      }
    }
  }
}
