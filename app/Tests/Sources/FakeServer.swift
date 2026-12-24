import Foundation
import HTTPTypes
import OpenAPIRuntime
import PDDServerApi
import Synchronization
@testable import PDD

/// 서버 대신 정해 둔 답을 내놓고, 무엇을 받았는지 남겨요. 답은 서버의 OpenAPI에서 만든 이름과 타입으로 정해요.
final class FakeServer: ClientTransport {
  private enum Answer {
    case success(status: Int, body: Data)
    case image(Data)
    case refusal(status: Int, body: Data)
    case failure(any Error)
  }

  private struct Received {
    let request: HTTPRequest
    let baseURL: URL
    let form: Data
  }

  private struct State {
    var answers: [String: Answer] = [:]
    /// 답을 내놓기 전에 할 일이에요. 받는 사이에 일어나는 일을 흉내 내요.
    var beforeReply: [String: @Sendable () async -> Void] = [:]
    var received: [String: [Received]] = [:]
    var live: AsyncStream<HTTPBody.ByteChunk>.Continuation?
  }

  /// 테스트에서 여는 프로젝트예요.
  static let project = "shop"

  private let state: Mutex<State> = .init(State())

  var server: Server {
    server {}
  }

  func server(_ onSignedOut: @escaping @Sendable () -> Void) -> Server {
    Server(url: URL(filePath: "/"), transport: self, onSignedOut: onSignedOut)
  }

  /// `project`를 주면 그 프로젝트에 물을 때만, `id`를 주면 주소가 그 id로 끝날 때만 이 답을 내놓아요.
  func answer(
    _ operation: String,
    in project: String? = nil,
    of id: String? = nil,
    status: Int = 200,
    with body: some Encodable,
  ) throws {
    let data = try JSONEncoder().encode(body)
    let key = [operation, project, id].compactMap(\.self).joined(separator: " ")
    state.withLock { $0.answers[key] = .success(status: status, body: data) }
  }

  func answer(_ operation: String, of id: String, withPNG image: Data) {
    state.withLock { $0.answers["\(operation) \(id)"] = .image(image) }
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
      .map { try JSONDecoder().decode(Form.self, from: $0.form) }
  }

  /// 마지막 요청에 붙여 보낸 열쇠예요.
  func authorization(of operation: String) -> String? {
    state.withLock { $0.received[operation]?.last?.request.headerFields[.authorization] }
  }

  func address(of operation: String) -> URL? {
    state.withLock { $0.received[operation]?.last?.baseURL }
  }

  /// 마지막 요청의 주소에서 `?` 뒤에 붙은 것이에요.
  func query(of operation: String) -> String? {
    let path = state.withLock { $0.received[operation]?.last?.request.path }
    return path.flatMap { URLComponents(string: $0)?.query }
  }

  func receivedCount(of operation: String) -> Int {
    state.withLock { $0.received[operation]?.count ?? 0 }
  }

  /// 이어 둔 앱에 바뀐 것을 알려요. 프로젝트의 목록은 프로젝트의 것이 아니에요.
  func tell(_ topic: Topic, in project: String = FakeServer.project) {
    tell(#"{"topic":"\#(topic.rawValue)","project":"\#(project)"}"#)
  }

  /// 이어 둔 앱에 프로젝트의 목록이 바뀌었다고 알려요.
  func tellDirectory() {
    tell(#"{"topic":"directory"}"#)
  }

  func cutLive() {
    state.withLock { $0.live?.finish() }
  }

  func send(
    _ request: HTTPRequest,
    body: HTTPBody?,
    baseURL: URL,
    operationID: String,
  ) async throws -> (HTTPResponse, HTTPBody?) {
    let form = try await Data(collecting: body ?? HTTPBody(), upTo: 1 << 20)
    let received = Received(request: request, baseURL: baseURL, form: form)
    let id = request.path?.split(separator: "/").last ?? ""
    let project = baseURL.lastPathComponent
    let answer = state.withLock {
      $0.received[operationID, default: []].append(received)
      return $0.answers["\(operationID) \(project) \(id)"] ?? $0.answers["\(operationID) \(id)"]
        ?? $0.answers[operationID]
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

    case .image(let body):
      return (HTTPResponse(status: .ok, headerFields: [.contentType: "image/png"]), HTTPBody(body))

    case .failure(let error):
      throw error

    case nil:
      throw URLError(.resourceUnavailable, userInfo: [NSLocalizedDescriptionKey: operationID])
    }
  }

  private func tell(_ change: String) {
    _ = state.withLock { $0.live?.yield(ArraySlice("data: \(change)\n\n".utf8)) }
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
