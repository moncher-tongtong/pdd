import SwiftUI

extension View {
  /// 이 뷰의 창이 키를 받기 시작하거나 그만둘 때 불러요. 무엇이 떴는지 묻지 않아서, 시트나 확인 창, 팝오버를 새로 더해도 저절로 걸려요. 맥이 아니면 시트가 떠도 창이 키를 놓지 않아서, 뜨는 양식이 `holdsKeys`로 스스로 알려요.
  func onTakingKeys(_ action: @escaping (Bool) -> Void) -> some View {
    #if os(macOS)
    background { KeyWindowReader(action: action) }
    #else
    modifier(KeyHolderCount(action: action))
    #endif
  }

  /// 이 양식이 떠 있는 동안 메뉴의 단축키가 뒤의 화면에 가지 않아요.
  func holdsKeys() -> some View {
    #if os(macOS)
    self
    #else
    modifier(HoldsKeys())
    #endif
  }
}

#if os(macOS)
/// 시트가 떠도 `appearsActive`는 그대로여서 창이 보내는 알림을 들어요.
private struct KeyWindowReader: NSViewRepresentable {
  final class Reader: NSView {
    var action: (Bool) -> Void = { _ in }

    override func viewDidMoveToWindow() {
      super.viewDidMoveToWindow()
      let center = NotificationCenter.default
      center.removeObserver(self)
      guard let window else { return }
      center.addObserver(
        self,
        selector: #selector(windowBecameKey),
        name: NSWindow.didBecomeKeyNotification,
        object: window,
      )
      center.addObserver(
        self,
        selector: #selector(windowResignedKey),
        name: NSWindow.didResignKeyNotification,
        object: window,
      )
    }

    @objc
    private func windowBecameKey() {
      action(true)
    }

    @objc
    private func windowResignedKey() {
      action(false)
    }
  }

  let action: (Bool) -> Void

  func makeNSView(context _: Context) -> Reader {
    Reader()
  }

  func updateNSView(_ reader: Reader, context _: Context) {
    reader.action = action
  }
}
#else
extension EnvironmentValues {
  @Entry fileprivate var keyHolders: Binding<Int>?
}

private struct KeyHolderCount: ViewModifier {
  let action: (Bool) -> Void
  @State private var holders = 0

  func body(content: Content) -> some View {
    content
      .environment(\.keyHolders, $holders)
      .onChange(of: holders) { action(holders == 0) }
  }
}

private struct HoldsKeys: ViewModifier {
  @Environment(\.keyHolders) private var holders

  func body(content: Content) -> some View {
    content
      .onAppear { holders?.wrappedValue += 1 }
      .onDisappear { holders?.wrappedValue -= 1 }
  }
}
#endif
