import SwiftUI

/// 글자나 그림만 한 작은 버튼이에요. 손가락으로 누르는 기기에서는 보이는 크기를 그대로 두고 누르는 자리만 넓혀요.
struct TouchStyle<Base: PrimitiveButtonStyle>: PrimitiveButtonStyle {
  let base: Base

  func makeBody(configuration: Configuration) -> some View {
    #if os(macOS)
    Button(configuration).buttonStyle(base)
    #else
    Button(role: configuration.role, action: configuration.trigger) {
      configuration.label.contentShape(TouchShape())
    }
    .buttonStyle(base)
    .contentShape(.accessibility, TouchShape())
    #endif
  }
}

extension PrimitiveButtonStyle {
  static func touch<Base>(_ base: Base) -> Self where Self == TouchStyle<Base> {
    TouchStyle(base: base)
  }
}

extension View {
  /// 손가락으로 쓰는 기기에서 화면 전체에 정해 두는 것이에요. 시트는 바깥에서 물려받지 않아서 시트마다 붙여요.
  func touchDefaults() -> some View {
    #if os(macOS)
    self
    #else
    // 화면 자판은 탭 막대를 가려서, 밀어 내릴 수 없으면 다른 탭으로 가지 못해요.
    buttonStyle(.touch(.automatic)).scrollDismissesKeyboard(.interactively)
    #endif
  }
}

#if !os(macOS)
/// 손가락으로 누르기에 모자란 만큼 사방으로 넓힌 자리예요.
private struct TouchShape: Shape {
  func path(in rect: CGRect) -> Path {
    Path(rect.insetBy(dx: min(0, (rect.width - 44) / 2), dy: min(0, (rect.height - 44) / 2)))
  }
}
#endif
