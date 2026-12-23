import Foundation
import OpenAPIRuntime

extension Error {
  /// 서버를 부르다 실패한 까닭을 사용자에게 보여 줄 말로 적은 것이에요.
  var reason: String {
    let cause = (self as? ClientError)?.underlyingError ?? self
    return switch cause {
    case is URLError: "서버에 연결하지 못했어요. 서버가 켜져 있는지, 설정의 주소가 맞는지 봐요."
    case is DecodingError: "앱과 서버의 버전이 맞지 않아요."
    default: cause.localizedDescription
    }
  }
}
