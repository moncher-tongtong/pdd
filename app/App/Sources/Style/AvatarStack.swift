import SwiftUI

/// 함께하는 사람들이에요. 넷부터는 몇 명인지만 보여 줘요.
struct AvatarStack: View {
  let names: [String]

  var body: some View {
    HStack(spacing: -5) {
      ForEach(names.prefix(3), id: \.self) { name in
        Avatar(name: name).background(Theme.surface, in: .circle)
      }
      if names.count > 3 {
        Text("+\(names.count - 3)")
          .font(.caption)
          .foregroundStyle(.secondary)
          .padding(.leading, 9)
      }
    }
    .accessibilityElement()
    .accessibilityLabel(names.joined(separator: ", "))
    .help(names.joined(separator: ", "))
  }
}
