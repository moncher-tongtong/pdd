import Foundation
import HTTPTypes
import OpenAPIRuntime

/// 서버가 받지 않은 요청을 오류로 바꿔서, 부르는 쪽은 받은 답만 다루게 해요.
struct RefusalMiddleware: ClientMiddleware {
  let onSignedOut: @Sendable () -> Void

  func intercept(
    _ request: HTTPRequest,
    body: HTTPBody?,
    baseURL: URL,
    operationID _: String,
    next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?),
  ) async throws -> (HTTPResponse, HTTPBody?) {
    let (response, answer) = try await next(request, body, baseURL)
    if response.status == .unauthorized {
      onSignedOut()
    }
    guard response.status.code < 400 else {
      throw try await ServerRefusal(answer, isMissing: response.status == .notFound)
    }
    return (response, answer)
  }
}
