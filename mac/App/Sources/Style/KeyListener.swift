import AppKit
import SwiftUI

extension View {
  /// 이 뷰가 떠 있는 동안 창에서 누른 키를 받아요. 처리했으면 참을 돌려줘요. 글자를 적고 있거나 ⌘, ⌥, ⌃와 함께 누른 키는 오지 않아요.
  func onKey(_ action: @escaping (KeyEquivalent) -> Bool) -> some View {
    background { KeyListener(action: action) }
  }
}

/// SwiftUI의 `onKeyPress`는 초점이 있는 뷰만 받아서 창 전체의 단축키로 쓸 수 없어요.
private struct KeyListener: NSViewRepresentable {
  final class Listener: NSView {
    var action: (KeyEquivalent) -> Bool = { _ in false }
    private var monitor: Any?

    override func viewDidMoveToWindow() {
      super.viewDidMoveToWindow()
      if let monitor {
        NSEvent.removeMonitor(monitor)
      }
      monitor = window == nil
        ? nil
        : NSEvent
          .addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            self?.handles(event) == true ? nil : event
          }
    }

    private func handles(_ event: NSEvent) -> Bool {
      guard
        let window,
        event.window === window,
        window.attachedSheet == nil,
        (window.firstResponder as? NSText)?.isEditable != true,
        event.modifierFlags.isDisjoint(with: [.command, .option, .control]),
        let character = event.charactersIgnoringModifiers?.first
      else { return false }
      return action(KeyEquivalent(character.latin))
    }
  }

  let action: (KeyEquivalent) -> Bool

  func makeNSView(context _: Context) -> Listener {
    Listener()
  }

  func updateNSView(_ listener: Listener, context _: Context) {
    listener.action = action
  }
}
