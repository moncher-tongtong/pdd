import SwiftUI

/// 한 역할에서 몇 명이 결정해야 하는지 정해요. 모자라게 정하면 서버가 까닭을 알려 줘요.
struct NeedStepper: View {
  let label: String
  let count: Double
  let change: (_ offset: Double) -> Void

  var body: some View {
    Stepper(
      label: {
        HStack(spacing: 6) {
          Text(label)
          Text(count == 0 ? "결정하지 않음" : "\(count.formatted())명")
            .monospacedDigit()
            .foregroundStyle(count == 0 ? .secondary : .primary)
        }
        .lineLimit(1)
      },
      onIncrement: { change(1) },
      onDecrement: count > 0 ? { change(-1) } : nil,
    )
    .font(.callout)
    .padding(.leading, 10)
    .padding(.trailing, 4)
    .padding(.vertical, 3)
    .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(Theme.hairline) }
  }
}
