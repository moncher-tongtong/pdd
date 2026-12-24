import SwiftUI

/// 역할을 더해요. 누가 맡을지는 ‘사람’에서 골라요.
struct NewRoleRow: View {
  let desk: TeamDesk
  @State private var label = ""
  @FocusState private var isNaming: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        TextField("역할 이름", text: $label)
          .textFieldStyle(.plain)
          .focused($isNaming)
          .fieldBox()
          .onSubmit(add)
        Button(action: add) {
          BusyLabel(title: "역할 더하기", isBusy: desk.isSaving(.newRole))
        }
        .disabled(label.isBlank)
      }
      .disabled(desk.isSaving(.newRole))
      RefusalLabel(reason: desk.refusals[.newRole])
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }

  private func add() {
    guard !label.isBlank else { return }
    Task {
      if await desk.addRole(label) {
        label = ""
        isNaming = true
      }
    }
  }
}
