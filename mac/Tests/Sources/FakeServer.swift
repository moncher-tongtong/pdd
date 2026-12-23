import Foundation
import HTTPTypes
import OpenAPIRuntime
import PDDApi
import Synchronization
@testable import PDD

/// 서버 대신 정해 둔 답을 내놓고, 무엇을 받았는지 남겨요. 답은 서버의 OpenAPI에서 만든 이름과 타입으로 정해요.
final class FakeServer: ClientTransport {
  private enum Answer {
    case success(status: Int, body: Data)
    case refusal(status: Int, body: Data)
    case failure(any Error)
  }

  private struct State {
    var answers: [String: Answer] = [:]
    /// 답을 내놓기 전에 할 일이에요. 받는 사이에 일어나는 일을 흉내 내요.
    var beforeReply: [String: @Sendable () async -> Void] = [:]
    var received: [String: [Data]] = [:]
    var live: AsyncStream<HTTPBody.ByteChunk>.Continuation?
  }

  private let state: Mutex<State> = .init(State())

  var server: Server {
    server {}
  }

  func server(_ onSignedOut: @escaping @Sendable () -> Void) -> Server {
    Server(url: URL(filePath: "/"), transport: self, onSignedOut: onSignedOut)
  }

  func answer(_ operation: String, status: Int = 200, with body: some Encodable) throws {
    let data = try JSONEncoder().encode(body)
    state.withLock { $0.answers[operation] = .success(status: status, body: data) }
  }

  func refuse(_ operation: String, status: Int = 400, because message: some Encodable) throws {
    let data = try JSONEncoder().encode(["message": message])
    state.withLock { $0.answers[operation] = .refusal(status: status, body: data) }
  }

  func fail(_ operation: String, with error: any Error) {
    state.withLock { $0.answers[operation] = .failure(error) }
  }

  func whileAnswering(_ operation: String, _ action: @escaping @Sendable () async -> Void) {
    state.withLock { $0.beforeReply[operation] = action }
  }

  func received<Form: Decodable>(_ operation: String, as _: Form.Type) throws -> [Form] {
    try state.withLock { $0.received[operation] ?? [] }
      .map { try JSONDecoder().decode(Form.self, from: $0) }
  }

  func receivedCount(of operation: String) -> Int {
    state.withLock { $0.received[operation]?.count ?? 0 }
  }

  /// 이어 둔 앱에 바뀌었다고 알려요.
  func tell(_ topic: Topic) {
    _ = state
      .withLock { $0.live?.yield(ArraySlice("data: {\"topic\":\"\(topic.rawValue)\"}\n\n".utf8)) }
  }

  func cutLive() {
    state.withLock { $0.live?.finish() }
  }

  func send(
    _: HTTPRequest,
    body: HTTPBody?,
    baseURL _: URL,
    operationID: String,
  ) async throws -> (HTTPResponse, HTTPBody?) {
    let form = try await Data(collecting: body ?? HTTPBody(), upTo: 1 << 20)
    let answer = state.withLock {
      $0.received[operationID, default: []].append(form)
      return $0.answers[operationID]
    }
    if operationID == Operations.GetLive.id {
      return live()
    }
    await state.withLock { $0.beforeReply[operationID] }?()
    switch answer {
    case .success(let status, let body),
         .refusal(let status, let body):
      return (
        HTTPResponse(status: .init(code: status), headerFields: [.contentType: "application/json"]),
        HTTPBody(body),
      )

    case .failure(let error):
      throw error

    case nil:
      throw URLError(.resourceUnavailable, userInfo: [NSLocalizedDescriptionKey: operationID])
    }
  }

  private func live() -> (HTTPResponse, HTTPBody?) {
    let (stream, continuation) = AsyncStream<HTTPBody.ByteChunk>.makeStream()
    state.withLock { $0.live = continuation }
    return (
      HTTPResponse(status: .ok, headerFields: [.contentType: "text/event-stream"]),
      HTTPBody(stream, length: .unknown, iterationBehavior: .single),
    )
  }
}
