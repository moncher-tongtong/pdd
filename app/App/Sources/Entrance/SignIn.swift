import CryptoKit
import Foundation

/// 브라우저에서 GitHub으로 로그인하고 앱으로 돌아오는 한 번이에요. 시작한 앱만 아는 값이 있어야 마칠 수 있어서, 돌아오는 주소를 남이 보아도 로그인하지 못해요.
struct SignIn {
  /// 돌아오는 주소의 앞부분이에요. 앱에 등록하면 아무 링크나 남의 코드를 앱에 넣을 수 있어서, 로그인을 시작한 브라우저에서만 받아요.
  static let scheme = "pdd"

  var verifier = SymmetricKey(size: .bits256).withUnsafeBytes { Data($0).base64URL }

  var challenge: String {
    Data(SHA256.hash(data: Data(verifier.utf8))).base64URL
  }

  /// 로그인이 끝나고 돌아온 주소에 적힌 코드예요. 로그인하지 못했으면 서버가 적은 까닭을 던져요.
  static func code(in returned: URL) throws -> String {
    let items = URLComponents(url: returned, resolvingAgainstBaseURL: false)?.queryItems
    guard let code = items?.first(where: { $0.name == "code" })?.value else {
      throw ServerRefusal(errorDescription: items?.first { $0.name == "problem" }?.value)
    }
    return code
  }

  func start(on server: URL) -> URL {
    server.appending(path: "sign-in/github")
      .appending(queryItems: [URLQueryItem(name: "challenge", value: challenge)])
  }
}

extension Data {
  fileprivate var base64URL: String {
    String(base64EncodedString().compactMap { letter in
      switch letter {
      case "+": "-"
      case "/": "_"
      case "=": nil
      default: letter
      }
    })
  }
}
