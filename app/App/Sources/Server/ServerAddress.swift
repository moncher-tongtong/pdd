import Foundation

/// 앱이 붙는 서버의 주소예요. 앱을 만들 때 `PDD_SERVER_URL`로 정해요.
enum ServerAddress {
  /// 실행할 때 `-server <주소>`를 주면 `UserDefaults`에 들어와요.
  static func url(in defaults: UserDefaults = .standard) -> URL {
    let address = defaults.string(forKey: "server")
      ?? Bundle.main.object(forInfoDictionaryKey: "PDDServerURL") as? String
      ?? ""
    guard let url = url(from: address) else {
      fatalError("서버의 주소가 아니에요: \(address)")
    }
    return url
  }

  /// `http://`를 빼고 적어도 받아요. 끝에 붙은 `/`를 남겨 두면 부르는 주소에서 `/`가 겹쳐 서버가 알아듣지 못해서 떼요.
  static func url(from address: String) -> URL? {
    let whole = address.contains("://") ? address : "http://\(address)"
    guard
      let url = URL(string: whole.replacing(/\/+$/, with: "")),
      url.host() != nil,
      ["http", "https"].contains(url.scheme)
    else { return nil }
    return url
  }
}
