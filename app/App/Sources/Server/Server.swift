import Foundation
import OpenAPIRuntime
import OpenAPIURLSession
import PDDServerApi

/// 앱이 붙는 PDD 서버예요. 서버가 받지 않은 요청은 `ServerRefusal`을 던져요.
struct Server: Sendable {
  let url: URL
  /// 계정과 프로젝트의 목록을 다뤄요. 프로젝트 안의 것은 `client(of:)`로 다뤄요.
  let client: Client
  let transport: any ClientTransport
  let middlewares: [any ClientMiddleware]

  /// `onSignedOut`은 로그인이 풀려서 서버가 받지 않을 때마다 불러요.
  init(
    url: URL,
    transport: any ClientTransport = URLSessionTransport(),
    onSignedOut: @escaping @Sendable () -> Void,
  ) {
    self.url = url
    self.transport = transport
    middlewares = [RefusalMiddleware(onSignedOut: onSignedOut), VersionMiddleware()]
    client = Client(serverURL: url, transport: transport, middlewares: middlewares)
  }
}
