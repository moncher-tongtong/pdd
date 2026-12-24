import Foundation

extension URL {
  /// `Settings.swift`의 `SERVER_URL`이에요.
  static var server: URL {
    guard
      let address = Bundle.main.object(forInfoDictionaryKey: "ServerURL") as? String,
      let url = URL(string: address)
    else { fatalError("Info.plist에 ServerURL이 없어요.") }
    return url
  }
}
