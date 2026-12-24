import Foundation
import Observation
import PDDServerApi

/// 이 서버를 누가 쓰고 있고 어느 프로젝트에 들어가는지예요. 서버마다 하나라서 창들이 함께 써요.
@MainActor
@Observable
final class Session {
  typealias Visit = Components.Schemas.SessionDto
  typealias Acceptance = Components.Schemas.AcceptanceDto

  enum Deed {
    case signIn
    case join
    case signOut
    case introduce
    case changePassword
    case accept
    case makeWorkspace
  }

  /// 아직 서버에 묻지 못했으면 없어요.
  private(set) var visit: Visit? {
    didSet {
      if let left = oldValue?.member, left != visit?.member {
        notices = NoticeWatch(client: server.client)
      }
      if let member = visit?.member {
        if let owner, owner != member {
          directory = Self.directory(of: server)
        }
        owner = member
      }
      connect()
    }
  }

  private(set) var problem: String?
  /// 들어간 프로젝트의 목록이에요. 로그인이 풀려도 남아 있다가, 다른 사람이 들어오면 새로 만들어요. 창은 이것이 새것이면 적던 것까지 새로 시작해요.
  private(set) var directory: Feed<Directory>
  /// 나를 기다리는 일이에요. 로그아웃하거나 다른 사람이 들어오면 새로 만들어요.
  private(set) var notices: NoticeWatch
  /// 계정을 만들지 않고 둘러보기로 했어요.
  var postponesAccount = false
  let server: Server
  let live: Live
  let errand: Errand<Deed> = .init()

  /// `directory`를 보던 사람이에요. 계정이 없이 둘러보고 있으면 없어요.
  @ObservationIgnored private var owner: String?
  @ObservationIgnored private var followers = 0 {
    didSet { connect() }
  }

  @ObservationIgnored private var isConnecting = false
  @ObservationIgnored private var following: Task<Void, Never>?

  init(server: (_ onSignedOut: @escaping @Sendable () -> Void) -> Server) {
    let (signedOut, continuation) = AsyncStream<Void>
      .makeStream(bufferingPolicy: .bufferingNewest(1))
    self.server = server { continuation.yield() }
    live = Live(server: self.server)
    directory = Self.directory(of: self.server)
    notices = NoticeWatch(client: self.server.client)
    Task { [weak self] in
      for await _ in signedOut {
        await self?.refresh()
      }
    }
  }

  /// 서버가 답할 때까지 누가 쓰는지 물어요.
  func enter() async {
    while visit == nil, !Task.isCancelled {
      await refresh()
      if visit == nil {
        do { try await Task.sleep(for: .seconds(2)) } catch { return }
      }
    }
  }

  /// 취소될 때까지 서버와 이어 두고 프로젝트의 목록을 따라가요. 여러 곳에서 불러도 한 번만 잇고, 로그인이 풀리면 멈췄다가 들어오면 다시 이어요.
  func follow() async {
    followers += 1
    let (cancelled, _) = AsyncStream<Void>.makeStream()
    for await _ in cancelled {}
    followers -= 1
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

  /// 내 이름과 이메일을 바꿔요. 바꿨으면 참이에요.
  func introduce(name: String, email: String) async -> Bool {
    await errand.run(.introduce) {
      let form = Components.Schemas.PersonFormDto(name: name, email: email)
      visit = try await server.client.putAccount(body: .json(form)).ok.body.json
    }
  }

  /// 바꿨으면 참이에요.
  func changePassword(from current: String, to next: String) async -> Bool {
    await errand.run(.changePassword) {
      let form = Components.Schemas.PasswordFormDto(current: current, next: next)
      visit = try await server.client.putPassword(body: .json(form)).ok.body.json
    }
  }

  /// 초대받은 곳에 들어가요. 들어가지 못했으면 답이 없어요.
  func accept(_ code: String) async -> Acceptance? {
    var acceptance: Acceptance?
    await errand.run(.accept) {
      acceptance = try await server.client.postAcceptance(body: .json(.init(code: code)))
        .ok.body.json
      await directory.refresh()
    }
    return acceptance
  }

  /// 만든 워크스페이스의 id를 돌려줘요. 만들지 못했으면 답이 없어요.
  func makeWorkspace(named name: String, organization: String?) async -> String? {
    var made: String?
    await errand.run(.makeWorkspace) {
      let form = Components.Schemas.WorkspaceFormDto(name: name, organization: organization)
      made = try await server.client.postWorkspace(body: .json(form)).created.body.json.id
      await directory.refresh()
    }
    return made
  }

  private func connect() {
    let isNeeded = followers > 0 && visit?.state.value1 != .signedOut
    guard isNeeded != isConnecting else { return }
    isConnecting = isNeeded
    guard isNeeded else {
      following?.cancel()
      return
    }
    following = Task { [following] in
      // 앞서 잇던 것이 끝나면서 새로 이은 것의 상태를 되돌리지 않게 기다려요.
      await following?.value
      async let live: Void = live.run()
      async let directory: Void = followDirectory()
      _ = await (live, directory)
    }
  }

  private func followDirectory() async {
    for await _ in live.directoryChanges() {
      await directory.refresh()
    }
  }

  private func refresh() async {
    do {
      visit = try await within(.seconds(10)) { [server] in
        try await server.client.getSession().ok.body.json
      }
      problem = nil
    } catch {
      if !Task.isCancelled {
        problem = error.reason
      }
    }
  }

  private static func directory(of server: Server) -> Feed<Directory> {
    // 다른 사람이 들어오면 이 `Feed`가 바뀌어서, 그때그때의 것을 `followDirectory`가 다시 받아요.
    Feed([]) { try await server.client.getDirectory().ok.body.json }
  }
}
