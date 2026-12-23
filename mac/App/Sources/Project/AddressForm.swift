import SwiftUI

/// 다른 곳에 떠 있는 서버의 주소를 적어요.
struct AddressForm: View {
  let open: (Project) -> Void
  @State private var address = ""

  private var project: Project? {
    Project(address: address)
  }

  var body: some View {
    HStack(spacing: 8) {
      TextField("서버 주소", text: $address, prompt: Text(verbatim: "https://pdd.example.com"))
        .textFieldStyle(.plain)
        .fieldBox()
        .frame(width: 260)
        .onSubmit(connect)
      Button("연결", action: connect)
        .buttonStyle(.borderedProminent)
        .disabled(project == nil)
    }
    .padding(14)
  }

  private func connect() {
    if let project {
      open(project)
    }
  }
}
