#if !os(macOS)
import SwiftUI

/// 물리 자판의 키는 초점이 있는 뷰로만 가요. 창에 붙인 제스처는 초점이 어디에 있든, 아무 데도 없어도 먼저 들어요.
struct KeyListener: UIViewRepresentable {
  final class Listener: UIView {
    var isFirst = false
    /// 꺼져 있으면 없어요.
    var action: ((KeyEquivalent) -> Bool)?

    override func didMoveToWindow() {
      super.didMoveToWindow()
      window?.keys.listeners.add(self)
    }

    /// 이 뷰가 있는 화면 위에 시트나 확인 창이 떠 있는지예요.
    var isCovered: Bool {
      var top = window?.rootViewController
      while let presented = top?.presentedViewController {
        top = presented
      }
      return top.map { !isDescendant(of: $0.view) } ?? true
    }
  }

  let isFirst: Bool
  let action: (KeyEquivalent) -> Bool

  func makeUIView(context _: Context) -> Listener {
    let listener = Listener()
    listener.isFirst = isFirst
    return listener
  }

  func updateUIView(_ listener: Listener, context: Context) {
    listener.action = context.environment.isEnabled ? action : nil
  }
}

extension UIWindow {
  fileprivate var keys: KeyRecognizer {
    if let keys = gestureRecognizers?.lazy.compactMap({ $0 as? KeyRecognizer }).first {
      return keys
    }
    let keys = KeyRecognizer()
    addGestureRecognizer(keys)
    return keys
  }
}

/// 창에 하나만 둬요.
private final class KeyRecognizer: UIGestureRecognizer {
  /// 자판의 누름은 2000에 HID 번호를 더한 종류로 오고, 기본값에는 들어 있지 않아요.
  private static let keyTypes = (UIKeyboardHIDUsage.keyboardA.rawValue...UIKeyboardHIDUsage
    .keyboardRightGUI.rawValue)
    .map { NSNumber(value: 2000 + $0) }

  var listeners: KeyListeners = .init()

  init() {
    super.init(target: nil, action: nil)
    allowedTouchTypes = []
    allowedPressTypes = Self.keyTypes
  }

  override func pressesBegan(_ presses: Set<UIPress>, with _: UIPressesEvent) {
    state = presses.contains(where: handles) ? .recognized : .failed
  }

  private func handles(_ press: UIPress) -> Bool {
    guard
      !(press.responder is any UITextInput),
      let window = view as? UIWindow,
      let key = press.key,
      key.modifierFlags.isDisjoint(with: [.command, .alternate, .control]),
      let equivalent = key.equivalent
    else { return false }
    return listeners.hear(equivalent, in: window)
  }
}

extension UIKey {
  fileprivate var equivalent: KeyEquivalent? {
    switch keyCode {
    case .keyboardReturnOrEnter: .return
    case .keyboardEscape: .escape
    case .keyboardTab: .tab
    case .keyboardDeleteOrBackspace: .delete
    case .keyboardUpArrow: .upArrow
    case .keyboardDownArrow: .downArrow
    case .keyboardLeftArrow: .leftArrow
    case .keyboardRightArrow: .rightArrow
    default: charactersIgnoringModifiers.first.map { KeyEquivalent($0.latin) }
    }
  }
}
#endif
