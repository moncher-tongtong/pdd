import Foundation
import OpenAPIRuntime
import OpenAPIURLSession
import PDDApi

/// PDD 서버에서 결정할 일을 받아요.
struct ServerDecisions: DecisionSource {
  private let client: Client

  init(server: URL) {
    client = Client(serverURL: server, transport: URLSessionTransport())
  }

  func decisions() async throws -> [Decision] {
    switch try await client.getTasks() {
    case .ok(let response):
      try response.body.json.map(Decision.init)
    case .undocumented(_, let payload):
      throw try await ServerRefusal(payload)
    }
  }

  func send(_ ballot: Ballot, to id: Decision.ID) async throws -> Decision {
    let form: Components.Schemas.VoteFormDto =
      switch ballot {
      case .approve: .init(approve: true)
      case .answer(let answer): .init(approve: true, note: answer)
      case .giveBack(let reason): .init(approve: false, note: reason)
      }
    switch try await client.postVote(path: .init(id: id), body: .json(form)) {
    case .created(let response):
      return try Decision(response.body.json)
    case .undocumented(_, let payload):
      throw try await ServerRefusal(payload)
    }
  }
}
