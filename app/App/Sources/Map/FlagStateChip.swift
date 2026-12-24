import PDDApi
import SwiftUI

/// 플래그가 원격에서 켜져 있는지예요.
struct FlagStateChip: View {
  let state: FlagState

  private var color: Color {
    switch state {
    case .on: Theme.passed
    case .partial: Theme.waiting
    case .missing: Theme.returned
    case .off,
         .unknown: Theme.secondary
    }
  }

  var body: some View {
    Text(state.label)
      .font(.subheadline)
      .foregroundStyle(color)
      .padding(.horizontal, 7)
      .padding(.vertical, 2)
      .overlay { Capsule().strokeBorder(Theme.hairline) }
  }
}
