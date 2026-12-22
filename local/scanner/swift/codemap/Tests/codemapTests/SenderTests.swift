import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
import Testing
@testable import codemap

struct SenderTests {
  private let server: URL

  init() throws {
    server = try #require(URL(string: "http://pdd.test"))
  }

  @Test
  func `제품 정의와 구조를 JSON으로 PUT 해요`() async throws {
    var sent = [String]()
    let sender = Sender(server: server) { request, body in
      sent.append(
        [
          request.httpMethod ?? "",
          request.url?.absoluteString ?? "",
          request.value(forHTTPHeaderField: "Content-Type") ?? "",
          String(decoding: body, as: UTF8.self),
        ].joined(separator: " ")
      )
      return (Data(), try Self.response(request, status: 204))
    }

    try await sender.send(structure: Data("{}".utf8), definition: Data("[]".utf8))

    #expect(sent == [
      "PUT http://pdd.test/api/definition application/json []",
      "PUT http://pdd.test/api/structure application/json {}",
    ])
  }

  @Test
  func `제품 정의가 없으면 구조만 보내요`() async throws {
    var paths = [String]()
    let sender = Sender(server: server) { request, _ in
      paths.append(request.url?.path ?? "")
      return (Data(), try Self.response(request, status: 204))
    }

    try await sender.send(structure: Data("{}".utf8), definition: nil)

    #expect(paths == ["/api/structure"])
  }

  @Test
  func `서버가 받지 않으면 서버가 적은 이유를 알려요`() async {
    let sender = Sender(server: server) { request, _ in
      (Data("nodes[0].anchor가 없어요".utf8), try Self.response(request, status: 400))
    }

    await #expect {
      try await sender.send(structure: Data("{}".utf8), definition: nil)
    } throws: { error in
      error.localizedDescription.contains("nodes[0].anchor가 없어요")
    }
  }

  private static func response(_ request: URLRequest, status: Int) throws -> URLResponse {
    try #require(
      HTTPURLResponse(
        url: request.url ?? URL(filePath: "/"),
        statusCode: status,
        httpVersion: nil,
        headerFields: nil,
      )
    )
  }
}
