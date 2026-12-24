import SwiftUI

#if os(macOS)
typealias NativeColor = NSColor
typealias NativeFont = NSFont
typealias NativePath = NSBezierPath
typealias NativeWindow = NSWindow
#else
typealias NativeColor = UIColor
typealias NativeFont = UIFont
typealias NativePath = UIBezierPath
typealias NativeWindow = UIWindow

extension UIColor {
  static let labelColor: UIColor = .label
}
#endif
