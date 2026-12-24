import SwiftUI

extension View {
  /// 지금 할 일 하나를 칠한 버튼이에요. 손가락으로 누르는 기기에서는 크게 보여 줘요.
  func mainButton() -> some View {
    #if os(macOS)
    buttonStyle(.borderedProminent)
    #else
    buttonStyle(.borderedProminent).controlSize(.large)
    #endif
  }
}
