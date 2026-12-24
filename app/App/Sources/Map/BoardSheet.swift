import SwiftUI

/// 판의 배율에 맞춰 커지는 내용이에요.
struct BoardSheet<Content: View>: View {
  let size: CGSize
  let zoom: BoardZoom
  /// 빈 곳을 눌렀을 때 해요.
  let clear: () -> Void
  @ContentBuilder let content: Content

  var body: some View {
    content
      .frame(width: size.width, height: size.height, alignment: .topLeading)
      .scaleEffect(zoom.scale, anchor: .topLeading)
      .frame(
        width: size.width * zoom.scale,
        height: size.height * zoom.scale,
        alignment: .topLeading,
      )
      .padding(BoardScroller.margin)
      .background {
        Button(action: clear) { Color.clear.contentShape(.rect) }
          .buttonStyle(.plain)
          .accessibilityHidden(true)
      }
      .ignoresSafeArea()
  }
}
