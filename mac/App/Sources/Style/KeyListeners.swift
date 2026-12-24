import SwiftUI

/// 키를 듣는 뷰들이에요. 창 전체의 것에 먼저 묻고, 받지 않으면 나머지에 먼저 뜬 것부터 차례로 물어요.
@MainActor
struct KeyListeners {
  private struct Entry {
    weak var listener: KeyListener.Listener?
  }

  private var entries: [Entry] = []

  mutating func add(_ listener: KeyListener.Listener) {
    entries.removeAll { $0.listener == nil || $0.listener === listener }
    entries.insert(Entry(listener: listener), at: listener.isFirst ? 0 : entries.endIndex)
  }

  /// 이 창에서 누른 키를 받은 뷰가 있으면 참이에요. 위에 다른 것이 떠서 덮인 뷰에는 묻지 않아요.
  func hear(_ key: KeyEquivalent, in window: NativeWindow) -> Bool {
    entries.compactMap(\.listener)
      .filter { $0.window === window && !$0.isCovered }
      .contains { $0.action?(key) == true }
  }
}
