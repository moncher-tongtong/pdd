import SwiftUI

/// 칩 옆에서 붙인 것을 떼요.
struct DetachButton: View {
  let title: String
  let detach: () -> Void

  var body: some View {
    Button(title, systemImage: "xmark.circle.fill", action: detach)
      .labelStyle(.iconOnly)
      .buttonStyle(.touch(.plain))
      .foregroundStyle(.secondary)
      .help(title)
  }
}
