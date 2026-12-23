import PDDApi
import SwiftUI

/// 맵을 어디까지 펼칠지 골라요.
struct LevelPicker: View {
  let desk: MapDesk

  var body: some View {
    HStack(spacing: 6) {
      ForEach(Level.allCases, id: \.self) { level in
        Button(level.label) { desk.open(level) }
          .buttonStyle(.pill(isSelected: level == desk.level))
      }
    }
  }
}
