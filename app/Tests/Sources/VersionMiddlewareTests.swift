import Foundation
import HTTPTypes
import OpenAPIRuntime
import Testing
@testable import PDD

@MainActor
struct VersionMiddlewareTests {
  /// 받은 요청만 남기고 답하지 않아요.
  private actor Ledger: ClientTransport {
    private(set) var requests: [HTTPRequest] = []

    func send(
      _ request: HTTPRequest,
      body _: HTTPBody?,
      baseURL _: URL,
      operationID _: String,
    ) async throws -> (HTTPResponse, HTTPBody?) {
      requests.append(request)
      throw URLError(.cannotConnectToHost)
    }
  }

  @Test
  func `Xcode에서 빌드한 앱도 함께 내놓는 서버와 버전이 같아요`() throws {
    struct Package: Decodable {
      let version: String
    }
    let file = URL(
      filePath: "../../../node/package.json",
      relativeTo: URL(filePath: #filePath),
    )
    let package = try JSONDecoder().decode(Package.self, from: Data(contentsOf: file))
    #expect(
      Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
        == package.version
    )
  }

  @Test
  func `모든 요청에 앱의 버전을 적어요`() async throws {
    let ledger = Ledger()
    let session = Session {
      Server(url: URL(filePath: "/"), transport: ledger, onSignedOut: $0)
    }
    await session.directory.refresh()
    await ProjectDesk(FakeServer.project, of: session, toaster: Toaster()).ideas.refresh()
    let version = try #require(
      Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
    )
    let field = try #require(HTTPField.Name("PDD-Version"))
    #expect(await ledger.requests.map { $0.headerFields[field] } == [version, version])
  }
}
