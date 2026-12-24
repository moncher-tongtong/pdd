import Foundation
import Observation
import PDDApi

/// 이 서버를 누가 쓰고 있는지예요.
@MainActor
@Observable
final class Session {
  typealias Visit = Components.Schemas.SessionDto

  enum Deed {
    case signIn
    case join
    case signOut
    case changePassword
  }

  /// 아직 서버에 묻지 못했으면 없어요.
  private(set) var visit: Visit? {
    didSet {
      guard let member = visit?.member else { return }
      if let owner, owner != member {
        workspace = Workspace(server: server)
      }
      owner = member
    }
  }

  private(set) var problem: String?
  /// 로그인이 풀려도 남아 있어서, 같은 사람이 돌아오면 적던 것부터 이어 써요. 다른 사람이 들어오면 새로 만들어요.
  private(set) var workspace: Workspace
  /// 계정을 만들지 않고 둘러보기로 했어요.
  var postponesAccount = false
  let server: Server
  let errand: Errand<Deed> = .init()

  /// `workspace`를 쓰던 사람이에요. 계정이 없이 둘러보고 있으면 없어요.
  @ObservationIgnored private var owner: String?
  @ObservationIgnored private let signedOut: AsyncStream<Void>

  init(server: (_ onSignedOut: @escaping @Sendable () -> Void) -> Server) {
    let (stream, continuation) = AsyncStream<Void>.makeStream(bufferingPolicy: .bufferingNewest(1))
    signedOut = stream
    self.server = server { continuation.yield() }
    workspace = Workspace(server: self.server)
  }

  /// 서버가 답할 때까지 묻고, 로그인이 풀릴 때마다 다시 물어요.
  func follow() async {
    while visit == nil, !Task.isCancelled {
      await refresh()
      if visit == nil {
        do { try await Task.sleep(for: .seconds(2)) } catch { return }
      }
    }
    for await _ in signedOut {
      await refresh()
    }
  }

  func signIn(email: String, password: String) async {
    await errand.run(.signIn) {
      let form = Components.Schemas.LoginFormDto(email: email, password: password)
      visit = try await server.client.postSession(body: .json(form)).created.body.json
    }
  }

  func join(_ form: Components.Schemas.AccountFormDto) async {
    await errand.run(.join) {
      visit = try await server.client.postAccount(body: .json(form)).created.body.json
    }
  }

  func signOut() async {
    await errand.run(.signOut) {
      _ = try await server.client.deleteSession().noContent
      visit = try await server.client.getSession().ok.body.json
    }
  }

  /// 바꿨으면 참이에요.
  func changePassword(from current: String, to next: String) async -> Bool {
    await errand.run(.changePassword) {
      let form = Components.Schemas.PasswordFormDto(current: current, next: next)
      visit = try await server.client.putPassword(body: .json(form)).ok.body.json
    }
  }

  private func refresh() async {
    do {
      visit = try await within(.seconds(10)) { [server] in
        try await server.client.getSession().ok.body.json
      }
      problem = nil
    } catch {
      problem = error.reason
    }
  }
}
