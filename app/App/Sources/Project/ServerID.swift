import Foundation

/// 어느 서버인지예요. 이 Mac의 서버는 켤 때마다 포트가 바뀔 수 있어서 주소로 부르지 않아요.
enum ServerID: Codable, Hashable {
  #if os(macOS)
  case thisMac
  #endif
  case remote(URL)
}

extension ServerID {
  /// `http://`를 빼고 적어도 받아요. 끝에 붙은 `/`를 남겨 두면 부르는 주소에서 `/`가 겹쳐 서버가 알아듣지 못해서 떼요.
  init?(address: String) {
    let whole = address.contains("://") ? address : "http://\(address)"
    guard
      let url = URL(string: whole.replacing(/\/+$/, with: "")),
      url.host() != nil,
      ["http", "https"].contains(url.scheme)
    else { return nil }
    self = .remote(url)
  }

  /// Bonjour가 알려 준 컴퓨터와 포트예요. 같은 네트워크의 누구나 적어 보낼 수 있어서 `.local` 이름의 꼴일 때만 받아요.
  init?(host: String, port: UInt16) {
    guard let name = host.wholeMatch(of: /([A-Za-z0-9-]{1,63}\.local)\.?/)?.output.1, port > 0
    else { return nil }
    self.init(address: "\(name):\(port)")
  }
}
