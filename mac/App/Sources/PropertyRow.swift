import SwiftUI

struct PropertyRow<Value: View>: View {
  let title: String
  @ContentBuilder let value: Value

  var body: some View {
    VStack(alignment: .leading, spacing: 5) {
      Text(title).font(.subheadline).foregroundStyle(.tertiary)
      HStack(spacing: 7) { value }
    }
    .accessibilityElement(children: .combine)
  }
}
