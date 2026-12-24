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
    case .cannotConnectToHost: "서버가 꺼져 있거나, 이 기기에 열려 있지 않아요."
    case .cannotFindHost,
         .dnsLookupFailed: "서버가 있는 컴퓨터를 찾지 못했어요. 잠들어 있거나 다른 네트워크에 있을 수 있어요."
    // 사용자가 로컬 네트워크를 막아도 시스템은 네트워크가 없다고 알려요.
    case .notConnectedToInternet: "네트워크에 연결하지 못했어요. 연결되어 있으면 설정에서 PDD의 로컬 네트워크를 켜요."
    case .timedOut: "서버가 답하지 않아요. 서버가 있는 컴퓨터가 잠들었을 수 있어요."
    default: "서버에 연결하지 못했어요."
    }
  }
}
