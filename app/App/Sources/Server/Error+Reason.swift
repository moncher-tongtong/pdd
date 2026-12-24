import Foundation
import OpenAPIRuntime

extension Error {
  /// 서버를 부르다 실패한 까닭을 사용자에게 보여 줄 말로 적은 것이에요.
  var reason: String {
    let cause = (self as? ClientError)?.underlyingError ?? self
    return switch cause {
    case let failure as URLError: failure.told
    case is DecodingError: "앱과 서버의 버전이 맞지 않아요."
    default: cause.localizedDescription
    }
  }
}

extension URLError {
  fileprivate var told: String {
    switch code {
    case .cannotConnectToHost: "서버가 꺼져 있어요."
    case .cannotFindHost,
         .dnsLookupFailed: "서버를 찾지 못했어요. 네트워크에 연결되어 있는지 확인해요."
    case .notConnectedToInternet: "네트워크에 연결되어 있지 않아요."
    case .timedOut: "서버가 답하지 않아요."
    default: "서버에 연결하지 못했어요."
    }
  }
}
