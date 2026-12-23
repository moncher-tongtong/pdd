import SwiftUI

/// 어느 서버에 붙어 있는지 보여 주고, 누르면 설정을 열어요.
struct ConnectionStatus: View {
  let address: ServerAddress
  let isConnected: Bool

  var body: some View {
    SettingsLink {
      HStack(spacing: 8) {
        Circle()
          .fill(isConnected ? Color.green : Theme.returned)
          .frame(width: 6, height: 6)
          .frame(width: 16)
        Text(isConnected ? "연결됨" : "연결 안 됨")
        Spacer()
        Text(
          verbatim: address.url.port.map { "\(address.url.host() ?? ""):\($0)" } ?? address.url
            .host() ?? ""
        )
        .font(.subheadline)
        .foregroundStyle(.tertiary)
        .lineLimit(1)
      }
      .foregroundStyle(.secondary)
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
