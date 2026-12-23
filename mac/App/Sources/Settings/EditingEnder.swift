import AppKit
import SwiftUI

extension View {
  /// 이 뷰가 떠 있는 동안 글자를 적던 칸의 밖을 누르면 적기를 끝내요.
  func endsEditingOutside() -> some View {
    background { EditingEnder() }
  }
}

/// macOS에서는 버튼이나 빈 곳을 눌러도 글자를 적던 칸이 초점을 놓지 않아요.
private struct EditingEnder: NSViewRepresentable {
  final class Listener: NSView {
    private var monitor: Any?

    override func viewDidMoveToWindow() {
      super.viewDidMoveToWindow()
      if let monitor {
        NSEvent.removeMonitor(monitor)
      }
      monitor = window == nil
        ? nil
        : NSEvent
          .addLocalMonitorForEvents(matching: .leftMouseDown) { [weak self] event in
            self?.endEditing(before: event)
            return event
          }
    }

    private func endEditing(before event: NSEvent) {
      guard
        let window,
        event.window === window,
        let editor = window.firstResponder as? NSText,
        !editor.visibleRect.contains(editor.convert(event.locationInWindow, from: nil))
      else { return }
      window.makeFirstResponder(nil)
    }
  }

  func makeNSView(context _: Context) -> Listener {
    Listener()
  }

  func updateNSView(_: Listener, context _: Context) {}
}
