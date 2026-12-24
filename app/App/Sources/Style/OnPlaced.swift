import SwiftUI

extension View {
  /// 이 뷰가 창에 놓인 다음에 불러요. 새로 뜬 칸에 초점을 줄 때 써요.
  func onPlaced(_ action: @escaping () -> Void) -> some View {
    #if os(macOS)
    background { PlacementReader(action: action) }
    #else
    onAppear(perform: action)
    #endif
  }
}

#if os(macOS)
/// SwiftUI는 창에 아직 없는 칸에 준 초점을 버려요. `onAppear`는 그 전에도 불려서 AppKit이 알려 줄 때까지 기다려요.
private struct PlacementReader: NSViewRepresentable {
  final class Reader: NSView {
    private let action: () -> Void

    init(action: @escaping () -> Void) {
      self.action = action
      super.init(frame: .zero)
    }

    @available(*, unavailable)
    required init?(coder _: NSCoder) {
      fatalError("init(coder:) has not been implemented")
    }

    override func viewDidMoveToWindow() {
      super.viewDidMoveToWindow()
      if window != nil {
        Task { action() }
      }
    }
  }

  let action: () -> Void

  func makeNSView(context _: Context) -> Reader {
    Reader(action: action)
  }

  func updateNSView(_: Reader, context _: Context) {}
}
#endif
