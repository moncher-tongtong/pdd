import PDDServerApi
import SwiftUI

/// 로그인한 사람이 초대 코드로 초대받은 곳에 들어가요. 들어간 프로젝트는 바로 열어요.
struct InviteCodeForm: View {
  let session: Session
  let open: (String) -> Void
  @State private var code = ""
  @FocusState private var isFocused: Bool
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    session.errand.running == .accept
  }

  var body: some View {
    SheetForm(width: 380, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("초대 코드 입력").font(.title2.weight(.semibold))
        Text("초대한 사람에게 받은 코드를 입력하면 초대받은 워크스페이스나 프로젝트에 들어가요.")
          .foregroundStyle(.secondary)
      }
      TextField("초대 코드", text: $code)
        #if !os(macOS)
        .keyboardType(.asciiCapable)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        #endif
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
      guard let acceptance = await session.accept(code) else { return }
      dismiss()
      if let project = acceptance.project {
        open(project)
      }
    }
  }
}
