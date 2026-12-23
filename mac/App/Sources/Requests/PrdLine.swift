import SwiftUI

/// 앞에 작은 그림을 둔 한 줄이에요. 길어지면 그림 옆에서 줄을 바꿔요.
struct PrdLine: View {
  let text: String
  let symbol: String

  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 10) {
      Image(systemName: symbol)
        .font(.callout)
        .foregroundStyle(.tertiary)
        .frame(width: 16)
        .accessibilityHidden(true)
      Text(text)
    }
  }
}
