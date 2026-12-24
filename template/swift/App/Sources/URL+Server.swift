import Foundation

extension URL {
  /// `AppTarget.swift`의 `ServerURL`이에요.
  static var server: URL {
    guard
      let address = Bundle.main.object(forInfoDictionaryKey: "ServerURL") as? String,
      let url = URL(string: address)
    else { fatalError("Info.plist에 ServerURL이 없어요.") }
    return url
  }
}
