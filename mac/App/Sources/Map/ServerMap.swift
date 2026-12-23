import Foundation
import OpenAPIRuntime
import OpenAPIURLSession
import PDDApi

/// PDD 서버에서 맵을 받아요.
struct ServerMap: MapSource {
  private let client: Client
  private let events: URLRequest

  init(server: URL) {
    client = Client(serverURL: server, transport: URLSessionTransport())
    // 맵이 바뀌지 않으면 서버가 아무것도 보내지 않아서 오래 기다려요.
    events = URLRequest(
      url: server.appending(path: "api/events"),
      timeoutInterval: 24 * 60 * 60,
    )
  }

  func charted() async throws -> Charted {
    switch try await client.getMap() {
    case .ok(let response):
      try response.body.json
    case .undocumented(_, let payload):
      throw try await ServerRefusal(payload)
    }
  }

  func changes() -> AsyncThrowingStream<Void, any Error> {
    AsyncThrowingStream { continuation in
      let task = Task {
        do {
          let (bytes, _) = try await URLSession.shared.bytes(for: events)
          continuation.yield()
          for try await line in bytes.lines where line.hasPrefix("data:") {
            continuation.yield()
          }
          continuation.finish(throwing: URLError(.networkConnectionLost))
        } catch {
          continuation.finish(throwing: error)
        }
      }
      continuation.onTermination = { _ in task.cancel() }
    }
  }
}
