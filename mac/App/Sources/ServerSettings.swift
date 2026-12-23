import SwiftUI

/// 앱이 붙을 서버를 정해요.
struct ServerSettings: View {
  @AppStorage(ServerAddress.key) private var address: ServerAddress = .initial
  @State private var draft = ""

  private var entered: ServerAddress? {
    ServerAddress(rawValue: draft)
  }

  var body: some View {
    Form {
      TextField("서버 주소", text: $draft, prompt: Text(ServerAddress.initial.rawValue))
        .onSubmit(connect)
      HStack {
        Text(entered == nil ? "http:// 나 https:// 로 시작하는 주소를 적어요." : "")
          .foregroundStyle(.secondary)
        Spacer()
        Button("연결하기", action: connect)
          .disabled(entered == nil || entered == address)
      }
    }
    .formStyle(.grouped)
    .frame(width: 460)
    .onAppear { draft = address.rawValue }
  }

  private func connect() {
    if let entered {
      address = entered
    }
  }
}
