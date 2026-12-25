import Foundation
import HTTPTypes
import OpenAPIRuntime

extension Error {
  /// 서버를 부르다 실패한 까닭을 사용자에게 보여 줄 말로 적은 것이에요.
  var reason: String {
    switch cause {
    case let failure as URLError: failure.told
    case is DecodingError: "Nod 앱과 서버의 버전이 맞지 않아요. Nod를 최신 버전으로 업데이트해 주세요."
    default: cause.localizedDescription
    }
  }

  /// 서버가 받지 않으면서 답한 상태예요.
  var status: HTTPResponse.Status? {
    (cause as? ServerRefusal)?.status
  }

  /// 앱이 오래돼서 서버가 받지 않았는지예요. 앱을 새로 받기 전에는 다시 물어도 답이 같아요.
  var isOutdated: Bool {
    status == .upgradeRequired
  }

  private var cause: any Error {
    (self as? ClientError)?.underlyingError ?? self
  }
}

extension URLError {
  fileprivate var told: String {
    switch code {
    case .cannotConnectToHost: "서버가 꺼져 있어요."
    case .cannotFindHost,
         .dnsLookupFailed: "서버를 찾지 못했어요. 네트워크에 연결되어 있는지 확인해 주세요."
    case .notConnectedToInternet: "네트워크에 연결되어 있지 않아요."
    case .timedOut: "서버가 응답하지 않아요."
    default: "서버에 연결하지 못했어요."
    }
  }
}
