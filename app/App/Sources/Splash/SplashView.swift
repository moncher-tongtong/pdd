import SwiftUI

/// 앱을 켜면 검은 바탕에 이름을 한 줄로 쓰고, 다 쓴 글씨가 한 번 끄덕여요.
struct SplashView: View {
  let finish: () -> Void
  @State private var progress = 0.0
  @State private var isNodding = false
  @Environment(\.accessibilityReduceMotion) private var reducesMotion

  var body: some View {
    Color.black
      .overlay {
        Lettering(progress: reducesMotion ? 1 : progress)
          .fill(.white)
          .visualEffect { [isNodding] lettering, geometry in
            lettering.offset(y: isNodding ? geometry.size.height * 0.07 : 0)
          }
          .aspectRatio(Lettering.ratio, contentMode: .fit)
          .containerRelativeFrame(.horizontal) { width, _ in min(width * 0.5, 480) }
      }
      .ignoresSafeArea()
      .accessibilityHidden(true)
      .task {
        do {
          try await play()
          finish()
        } catch {
          // 창이 닫혀서 그만둔 거예요.
        }
      }
  }

  private func play() async throws {
    guard !reducesMotion else {
      return try await Task.sleep(for: .milliseconds(600))
    }
    withAnimation(.easeInOut(duration: 1.2)) { progress = 1 }
    try await Task.sleep(for: .milliseconds(1250))
    withAnimation(.easeInOut(duration: 0.2)) { isNodding = true }
    try await Task.sleep(for: .milliseconds(200))
    withAnimation(.easeInOut(duration: 0.25)) { isNodding = false }
    try await Task.sleep(for: .milliseconds(450))
  }
}
