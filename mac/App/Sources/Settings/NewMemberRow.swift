import SwiftUI

/// 사람을 더해요. 더한 뒤에 초대하고 역할을 맡겨요.
struct NewMemberRow: View {
  let desk: TeamDesk
  @State private var name = ""
  @State private var email = ""
  @FocusState private var isNaming: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        TextField("이름", text: $name).focused($isNaming).fieldBox().frame(maxWidth: 150)
        TextField("이메일 (선택)", text: $email).fieldBox()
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
      if await desk.addMember(name: name, email: email) {
        (name, email) = ("", "")
        isNaming = true
      }
    }
  }
}
