import AppKit
import SwiftUI

extension View {
  /// 이 뷰가 떠 있는 동안 창에서 누른 키를 받아요. 처리했으면 참을 돌려줘요. 뷰가 꺼져 있거나 글자를 적고 있으면 오지 않고, ⌘, ⌥, ⌃와 함께 누른 키도 오지 않아요.
  /// `isFirst`면 창의 다른 뷰보다 먼저 받아요.
  func onKey(
    isFirst: Bool = false,
    _ action: @escaping (KeyEquivalent) -> Bool,
  ) -> some View {
    background { KeyListener(isFirst: isFirst, action: action) }
  }
}

/// SwiftUI의 `onKeyPress`는 초점이 있는 뷰만 받아서 창 전체의 단축키로 쓸 수 없어요.
struct KeyListener: NSViewRepresentable {
  final class Listener: NSView {
    var isFirst = false
    /// 꺼져 있으면 없어요.
    var action: ((KeyEquivalent) -> Bool)?

    override func viewDidMoveToWindow() {
      super.viewDidMoveToWindow()
      KeyListeners.app.add(self)
    }
  }

  let isFirst: Bool
  let action: (KeyEquivalent) -> Bool

  func makeNSView(context _: Context) -> Listener {
    let listener = Listener()
    listener.isFirst = isFirst
    return listener
  }

  func updateNSView(_ listener: Listener, context: Context) {
    listener.action = context.environment.isEnabled ? action : nil
  }
}

extension KeyListeners {
  /// 앱의 모든 창에서 누른 키를 한 번만 들어요. 뷰마다 따로 들으면 AppKit이 누구를 먼저 부를지 정해져 있지 않아요.
  fileprivate static let app: KeyListeners = {
    let listeners = KeyListeners()
    NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
      listeners.handle(event) ? nil : event
    }
    return listeners
  }()
}
