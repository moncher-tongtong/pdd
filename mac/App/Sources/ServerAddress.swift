import Foundation

/// 앱이 붙을 서버의 주소예요. 이 컴퓨터의 설정에 적어 둬요.
struct ServerAddress: RawRepresentable, Hashable {
  static let key = "serverAddress"
  static let initial: ServerAddress = .init(url: URL(string: "http://127.0.0.1:3000")!)

  let url: URL

  var rawValue: String {
    url.absoluteString
  }
}

extension ServerAddress {
  init?(rawValue: String) {
    guard let url = URL(string: rawValue), url.host() != nil, ["http", "https"].contains(url.scheme)
    else { return nil }
    self.url = url
  }
}
