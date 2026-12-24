import SwiftUI

/// 사람의 말이 아니라 정해진 꼴을 적는 칸이에요.
enum FieldKind {
  case address
  case email
  case code
}

extension View {
  /// 화면 자판을 적을 것에 맞추고, 적은 글자를 고치거나 대문자로 바꾸지 않아요.
  func field(for kind: FieldKind) -> some View {
    #if os(macOS)
    self
    #else
    keyboardType(kind.keyboard).textInputAutocapitalization(.never).autocorrectionDisabled()
    #endif
  }
}

#if !os(macOS)
extension FieldKind {
  fileprivate var keyboard: UIKeyboardType {
    switch self {
    case .address: .URL
    case .email: .emailAddress
    case .code: .asciiCapable
    }
  }
}
#endif
