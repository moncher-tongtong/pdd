import Foundation
import HTTPTypes
import OpenAPIRuntime

/// 서버를 띄운 사람이라고 알리는 열쇠를 요청마다 붙여요.
struct KeyMiddleware: ClientMiddleware {
  let key: String

  func intercept(
    _ request: HTTPRequest,
    body: HTTPBody?,
    baseURL: URL,
    operationID _: String,
    next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?),
  ) async throws -> (HTTPResponse, HTTPBody?) {
    var request = request
    request.headerFields[.authorization] = "Bearer \(key)"
    return try await next(request, body, baseURL)
  }
}
