import Foundation
import HTTPTypes
import OpenAPIRuntime
import Testing
@testable import PDD

struct ServerRefusalTests {
  private func refusal(
    to response: HTTPResponse,
    with body: HTTPBody?,
    onSignedOut: @escaping @Sendable () -> Void = {},
  ) async -> ServerRefusal? {
    await #expect(throws: ServerRefusal.self) {
      try await RefusalMiddleware(onSignedOut: onSignedOut).intercept(
        HTTPRequest(method: .get, scheme: nil, authority: nil, path: "/"),
        body: nil,
        baseURL: URL(filePath: "/"),
        operationID: "",
      ) { _, _, _ in (response, body) }
    }
  }

  @Test
  func `서버가 아닌 곳이 답하면 그 글을 보여 주지 않아요`() async {
    let missing = HTTPResponse(status: .notFound)
    let page = HTTPResponse(
      status: .ok,
      headerFields: [.contentType: "text/html; charset=utf-8"],
    )
    let answers: [(HTTPResponse, HTTPBody?)] = [
      (missing, "<h1>Not Found</h1>"),
      (missing, #"{"error":"no healthy upstream"}"#),
      (missing, nil),
      (page, "<h1>Maintenance</h1>"),
    ]
    for (response, body) in answers {
      let refusal = await refusal(to: response, with: body)
      #expect(refusal?.reason == "서버가 잠시 응답하지 못하고 있어요. 잠시 뒤에 다시 시도해 주세요.")
      #expect(refusal?.isMissing == false)
    }
  }

  @Test
  func `서버가 아닌 곳이 401로 답하면 로그인이 풀린 것으로 보지 않아요`() async {
    await confirmation(expectedCount: 0) { signedOut in
      _ = await refusal(to: HTTPResponse(status: .unauthorized), with: "<h1>401</h1>") {
        signedOut()
      }
    }
  }
}
