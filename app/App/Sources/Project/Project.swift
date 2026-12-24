import Foundation

/// 창이 여는 프로젝트예요. 이 컴퓨터에 있는 앱의 저장소 폴더이거나, 다른 곳에 떠 있는 서버의 주소예요.
struct Project: RawRepresentable, Codable, Hashable {
  let url: URL

  var rawValue: String {
    url.absoluteString
  }

  var isFolder: Bool {
    url.isFileURL
  }

  var name: String {
    isFolder ? url.lastPathComponent : address
  }

  /// 이름이 같은 것을 구별할 자리예요.
  var place: String {
    isFolder ? (url.path(percentEncoded: false) as NSString).abbreviatingWithTildeInPath : address
  }

  private var address: String {
    [url.host(), url.port.map(String.init)].compactMap(\.self).joined(separator: ":")
  }
}

extension Project {
  init(folder: URL) {
    url = URL(filePath: folder.path(percentEncoded: false), directoryHint: .isDirectory)
      .standardizedFileURL
  }

  /// `http://`를 빼고 적어도 받아요.
  init?(address: String) {
    self.init(rawValue: address.contains("://") ? address : "http://\(address)")
  }

  /// 서버의 주소는 끝에 붙은 `/`를 떼요. 남겨 두면 부르는 주소에서 `/`가 겹쳐 서버가 알아듣지 못해요.
  init?(rawValue: String) {
    let address = rawValue.hasPrefix("file:") ? rawValue : rawValue.replacing(/\/+$/, with: "")
    guard
      let url = URL(string: address),
      url.isFileURL || url.host() != nil && ["http", "https"].contains(url.scheme)
    else { return nil }
    self.url = url
  }
}
