import SwiftUI

/// 바뀐 줄이에요. 넓으면 긴 줄을 접고, 좁으면 접지 않고 옆으로 밀어서 봐요.
struct PatchLines: View {
  let patch: Patch
  @Narrow private var isNarrow
  @ScaledMetric private var scale = 1.0
  @State private var room = 0.0

  var body: some View {
    if isNarrow {
      ScrollView(.horizontal) {
        PatchView(patch: patch, scale: scale, room: room)
      }
      .onGeometryChange(for: Double.self) { $0.size.width } action: { room = $0 }
    } else {
      PatchView(patch: patch, scale: scale)
    }
  }
}
