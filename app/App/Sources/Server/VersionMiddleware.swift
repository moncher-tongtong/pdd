import Foundation
import HTTPTypes
import OpenAPIRuntime

/// 서버가 오래된 앱을 알아보고 새로 받으라고 답할 수 있게, 요청마다 앱의 버전을 적어요.
struct VersionMiddleware: ClientMiddleware {
  func intercept(
    _ request: HTTPRequest,
    body: HTTPBody?,
    baseURL: URL,
    operationID _: String,
    next: @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (HTTPResponse, HTTPBody?),
  ) async throws -> (HTTPResponse, HTTPBody?) {
    var request = request
    if let field = HTTPField.Name("PDD-Version") {
      request.headerFields[field] =
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
    }
    return try await next(request, body, baseURL)
  }
}
