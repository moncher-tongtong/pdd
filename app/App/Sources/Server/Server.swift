import Foundation
import OpenAPIRuntime
import OpenAPIURLSession
import PDDApi

/// 창 하나가 붙어 있는 PDD 서버예요. 서버가 받지 않은 요청은 `ServerRefusal`을 던져요.
struct Server: Sendable {
  let url: URL
  let client: Client

  /// `onSignedOut`은 로그인이 풀려서 서버가 받지 않을 때마다 불러요.
  init(
    url: URL,
    transport: any ClientTransport = URLSessionTransport(),
    onSignedOut: @escaping @Sendable () -> Void = {},
  ) {
    self.url = url
    client = Client(
      serverURL: url,
      transport: transport,
      middlewares: [RefusalMiddleware(onSignedOut: onSignedOut)],
    )
  }
}
