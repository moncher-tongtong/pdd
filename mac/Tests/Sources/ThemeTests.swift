import SwiftUI
import Testing
@testable import PDD

@MainActor
struct ThemeTests {
  /// 가운데의 밝기예요. WCAG가 정한 대로 재요.
  private func luminance(of view: some View, in scheme: ColorScheme) throws -> Double {
    let renderer = ImageRenderer(
      content: view
        .font(.system(size: 60))
        .frame(width: 20, height: 20)
        .environment(\.colorScheme, scheme)
    )
    let bitmap = try NSBitmapImageRep(cgImage: #require(renderer.cgImage))
      .converting(to: .sRGB, renderingIntent: .relativeColorimetric)
    let color = try #require(bitmap?.colorAt(x: 10, y: 10))
    let linear = [color.redComponent, color.greenComponent, color.blueComponent].map { value in
      value <= 0.04045 ? value / 12.92 : pow((value + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  }

  @Test(arguments: [ColorScheme.light, .dark])
  func `흐린 글도 바탕과 대비가 4.5를 넘어요`(scheme: ColorScheme) throws {
    for background in [Theme.surface, Theme.raised] {
      let bare = try luminance(of: background, in: scheme)
      let text = try luminance(
        of: Text("█").foregroundStyle(.secondary).background(background),
        in: scheme,
      )
      #expect((max(text, bare) + 0.05) / (min(text, bare) + 0.05) >= 4.5)
    }
  }
}
