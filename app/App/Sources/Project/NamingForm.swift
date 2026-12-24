import SwiftUI

/// 이름만 적으면 만들어지는 곳의 양식이에요. 만들면 바로 열어요.
struct NamingForm: View {
  let title: String
  let guide: String
  let field: String
  let session: Session
  /// 만든 곳에서 열 워크스페이스의 id를 돌려줘요. 만들지 못했으면 답이 없어요.
  let make: (String) async -> String?
  let open: (String) -> Void
  @State private var name = ""
  @FocusState private var isNaming: Bool
  @Environment(\.dismiss) private var dismiss

  private var isBusy: Bool {
    session.errand.running != nil
  }

  var body: some View {
    SheetForm(width: 400, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text(title).font(.title2.weight(.semibold))
        Text(guide).foregroundStyle(.secondary)
      }
      TextField(field, text: $name)
        .textFieldStyle(.plain)
        .focused($isNaming)
        .onPlaced { isNaming = true }
        .fieldBox()
        .onSubmit(submit)
        .disabled(isBusy)
      RefusalLabel(reason: session.errand.refusal)
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isBusy)
        Button(action: submit) { BusyLabel(title: "만들기", isBusy: isBusy) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(name.isBlank || isBusy)
      }
    }
    .interactiveDismissDisabled(isBusy)
    .onAppear { session.errand.dismissRefusal() }
  }

  private func submit() {
    guard !name.isBlank else { return }
    Task {
      if let made = await make(name) {
        dismiss()
        open(made)
      }
    }
  }
}
