import SwiftUI

/// 역할을 더해요. 누가 맡을지는 ‘사람’에서 골라요.
struct NewRoleRow: View {
  let desk: TeamDesk
  @State private var label = ""
  @FocusState private var isNaming: Bool
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 8))
    VStack(alignment: .leading, spacing: 8) {
      row {
        TextField("역할 이름", text: $label)
          .textFieldStyle(.plain)
          .focused($isNaming)
          .fieldBox()
          .onSubmit(add)
        Button(action: add) {
          BusyLabel(title: "역할 추가하기", isBusy: desk.errands.isRunning(.newRole))
        }
        .disabled(label.isBlank)
      }
      .disabled(desk.errands.isRunning(.newRole))
      RefusalLabel(reason: desk.errands.refusals[.newRole])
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
