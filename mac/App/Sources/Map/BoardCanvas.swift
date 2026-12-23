import SwiftUI

/// SwiftUI로 그린 내용을 `BoardScroller` 위에 놓아요.
struct BoardCanvas<Content: View>: NSViewRepresentable {
  let size: CGSize
  let focus: CGRect?
  let remote: BoardRemote
  let clear: () -> Void
  @ContentBuilder let content: Content

  func makeCoordinator() -> Coordinator {
    Coordinator()
  }

  func makeNSView(context: Context) -> BoardScroller {
    let scroller = BoardScroller()
    let host = NSHostingView(rootView: sheet(zoom: scroller.zoom))
    host.sizingOptions = []
    scroller.documentView = host
    context.coordinator.host = host
    remote.scroller = scroller
    return scroller
  }

  func updateNSView(_ scroller: BoardScroller, context: Context) {
    context.coordinator.host?.rootView = sheet(zoom: scroller.zoom)
    scroller.resize(to: size)
    if context.coordinator.focus != focus {
      context.coordinator.focus = focus
      // 고르면 함께 열리는 패널이 판을 좁힌 뒤에 재야 해요.
      Task {
        if let focus {
          scroller.reveal(focus)
        }
      }
    }
  }

  private func sheet(zoom: BoardZoom) -> BoardSheet<Content> {
    BoardSheet(size: size, zoom: zoom, clear: clear) { content }
  }

  final class Coordinator {
    var host: NSHostingView<BoardSheet<Content>>?
    var focus: CGRect?
  }
}
