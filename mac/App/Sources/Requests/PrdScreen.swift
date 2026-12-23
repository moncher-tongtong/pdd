import PDDApi
import SwiftUI

/// 바뀌는 화면 하나예요. 어디에 나오고 언제 달라지는지 보여 줘요.
struct PrdScreen: View {
  let screen: Components.Schemas.PrdScreenDto

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      VStack(alignment: .leading, spacing: 3) {
        Text(screen.label).fontWeight(.medium)
        Text(screen.place).foregroundStyle(.secondary)
      }
      ForEach(screen.states, id: \.self) { PrdLine(text: $0, symbol: "circle.lefthalf.filled") }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(14)
    .background(Theme.raised, in: .rect(cornerRadius: 10))
    .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline) }
    .accessibilityElement(children: .combine)
  }
}
