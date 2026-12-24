import SwiftUI

/// 이 서버를 처음 쓰는 사람을 워크스페이스에 더하고 초대해요.
struct NewPersonForm: View {
  let desk: WorkspaceDesk
  @State private var name = ""
  @FocusState private var isNaming: Bool
  @Environment(\.dismiss) private var dismiss

  private var isAdding: Bool {
    desk.errands.isRunning(.newPerson)
  }

  var body: some View {
    SheetForm(width: 400, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("사람 더하기").font(.title2.weight(.semibold))
        Text("더하면 이 사람에게 보낼 초대 코드가 나와요. 맡을 역할은 프로젝트마다 정해요.")
          .foregroundStyle(.secondary)
      }
      TextField("이름", text: $name)
        .textFieldStyle(.plain)
        .focused($isNaming)
        .onPlaced { isNaming = true }
        .fieldBox()
        .onSubmit(add)
        .disabled(isAdding)
      RefusalLabel(reason: desk.errands.refusals[.newPerson])
    } actions: {
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isAdding)
        Button(action: add) { BusyLabel(title: "더하고 초대하기", isBusy: isAdding) }
          .buttonStyle(.prominent)
          .keyboardShortcut(.defaultAction)
          .disabled(name.isBlank || isAdding)
      }
    }
    .interactiveDismissDisabled(isAdding)
    .onAppear { desk.errands.dismissRefusal(.newPerson) }
  }

  private func add() {
    guard !name.isBlank else { return }
    Task { await desk.addPerson(named: name) }
  }
}
