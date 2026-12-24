import SwiftUI

/// 사람을 더해요. 더한 뒤에 초대하고 역할을 맡겨요.
struct NewMemberRow: View {
  let desk: TeamDesk
  @State private var name = ""
  @FocusState private var isNaming: Bool
  @Narrow private var isNarrow

  var body: some View {
    let fields = isNarrow
      ? AnyLayout(VStackLayout(alignment: .trailing, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 8))
    VStack(alignment: .leading, spacing: 8) {
      fields {
        TextField("이름", text: $name)
          .focused($isNaming)
          .fieldBox()
        Button(action: add) {
          BusyLabel(title: "사람 더하기", isBusy: desk.isSaving(.newMember))
        }
        .disabled(name.isBlank)
      }
      .textFieldStyle(.plain)
      .onSubmit(add)
      .disabled(desk.isSaving(.newMember))
      RefusalLabel(reason: desk.refusals[.newMember])
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }

  private func add() {
    guard !name.isBlank else { return }
    Task {
      if await desk.addMember(name: name) {
        name = ""
        isNaming = true
      }
    }
  }
}
