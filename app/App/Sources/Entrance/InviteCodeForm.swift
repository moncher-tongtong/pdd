import SwiftUI

/// 이미 로그인한 사람이 초대 코드로 다른 프로젝트에 들어가요.
struct InviteCodeForm: View {
  let session: Session
  @State private var code = ""
  @FocusState private var isFocused: Bool
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    session.errand.running == .accept
  }

  var body: some View {
    SheetForm(width: 380, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("초대 코드 넣기").font(.title2.weight(.semibold))
        Text("초대한 사람에게 받은 코드를 적으면 그 프로젝트가 목록에 나와요.").foregroundStyle(.secondary)
      }
      TextField("초대 코드", text: $code)
        .field(for: .code)
        .focused($isFocused)
        .onPlaced { isFocused = true }
        .fieldBox()
        .textFieldStyle(.plain)
        .onSubmit(accept)
      RefusalLabel(reason: session.errand.refusal)
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button(action: accept) { BusyLabel(title: "들어가기", isBusy: isBusy) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(code.isBlank || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .onAppear { session.errand.dismissRefusal() }
  }

  private func accept() {
    guard !code.isBlank else { return }
    Task {
      if await session.accept(code) {
        dismiss()
      }
    }
  }
}
