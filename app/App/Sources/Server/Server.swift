import Foundation
import OpenAPIRuntime
import OpenAPIURLSession
import PDDServerApi

/// 컴퓨터마다 하나씩 떠 있는 PDD 서버예요. 서버가 받지 않은 요청은 `ServerRefusal`을 던져요.
struct Server: Sendable {
  let url: URL
  /// 계정과 프로젝트의 목록을 다뤄요. 프로젝트 안의 것은 `client(of:)`로 다뤄요.
  let client: Client
  let transport: any ClientTransport
  let middlewares: [any ClientMiddleware]

  /// `key`는 서버를 띄운 사람만 할 수 있는 일에 필요해요. `onSignedOut`은 로그인이 풀려서 서버가 받지 않을 때마다 불러요.
  init(
    url: URL,
    key: String? = nil,
    transport: any ClientTransport = URLSessionTransport(),
    onSignedOut: @escaping @Sendable () -> Void = {},
  ) {
    self.url = url
    self.transport = transport
    middlewares = [RefusalMiddleware(onSignedOut: onSignedOut)] +
      (key.map { [KeyMiddleware(key: $0)] } ?? [])
    client = Client(serverURL: url, transport: transport, middlewares: middlewares)
  }
}
