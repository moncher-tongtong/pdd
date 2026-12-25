import PDDServerApi
import SwiftUI

/// 내 이름을 바꿔요.
struct PersonForm: View {
  let session: Session
  @State private var name: String
  @Environment(\.dismiss) private var dismiss

  init(session: Session) {
    self.session = session
    _name = State(initialValue: session.me?.name ?? "")
  }

  private var isBusy: Bool {
    session.errand.running == .introduce
  }

  var body: some View {
    SheetForm(width: 380, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("이름 바꾸기").font(.title2.weight(.semibold))
        Text("들어간 모든 프로젝트에서 바뀐 이름으로 보여요.").foregroundStyle(.secondary)
      }
      TextField("이름", text: $name)
        .textContentType(.name)
        .fieldBox()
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
          .disabled(name.isBlank || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .onAppear { session.errand.dismissRefusal() }
  }

  private func change() {
    Task {
      if await session.introduce(name: name) {
        dismiss()
      }
    }
  }
}
