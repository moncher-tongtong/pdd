import SwiftUI

/// 지금 할 일 하나를 칠한 버튼이에요.
struct ProminentStyle: PrimitiveButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    Button(configuration).buttonStyle(.borderedProminent).tint(Theme.fill)
  }
}

extension PrimitiveButtonStyle where Self == ProminentStyle {
  static var prominent: Self {
    ProminentStyle()
  }
}
