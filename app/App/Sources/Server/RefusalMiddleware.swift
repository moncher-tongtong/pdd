import Foundation
import HTTPTypes
import OpenAPIRuntime

/// 서버가 받지 않았거나 프록시가 대신 답한 요청을 오류로 바꿔서, 부르는 쪽은 서버의 답만 다루게 해요.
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
    // 서버는 앱에 웹 페이지로 답하지 않아서, 웹 페이지면 상태가 200이어도 프록시가 대신 답한 것이에요.
    let isPage = response.headerFields[.contentType]?.hasPrefix("text/html") == true
    guard response.status.code < 400, !isPage else {
      let refusal = await ServerRefusal(answer, status: response.status)
      if refusal.status == .unauthorized {
        onSignedOut()
      }
      throw refusal
    }
    return (response, answer)
  }
}
