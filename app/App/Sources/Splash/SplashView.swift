import SwiftUI

/// 앱을 켜면 검은 바탕에 이름을 한 줄로 써요.
struct SplashView: View {
  let finish: () -> Void
  @State private var progress = 0.0
  @Environment(\.accessibilityReduceMotion) private var reducesMotion

  var body: some View {
    Color.black
      .overlay {
        Lettering(progress: reducesMotion ? 1 : progress)
          .fill(.white)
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
    try await Task.sleep(for: .milliseconds(1600))
  }
}
