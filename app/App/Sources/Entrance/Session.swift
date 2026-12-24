import AuthenticationServices
import Foundation
import Observation
import PDDServerApi

/// 서버를 누가 쓰고 있고 어느 프로젝트에 들어가는지예요. 앱에 하나라서 창들이 함께 써요.
@MainActor
@Observable
final class Session {
  typealias Visit = Components.Schemas.SessionDto
  typealias Acceptance = Components.Schemas.AcceptanceDto

  enum Deed {
    case signIn
    case signOut
    case introduce
    case accept
    case makeOrganization
    case makeWorkspace
  }

  /// 아직 서버에 묻지 못했으면 없어요.
  private(set) var visit: Visit? {
    didSet {
      if let left = oldValue?.me, left.value1.id != me?.id {
        notices = NoticeWatch(client: server.client)
      }
      if let me {
        if let owner, owner != me.id {
          directory = Self.directory(of: server)
        }
        owner = me.id
      }
      connect()
    }
  }

  private(set) var problem: String?
  /// 들어간 프로젝트의 목록이에요. 로그인이 풀려도 남아 있다가, 다른 사람이 들어오면 새로 만들어요. 창은 이것이 새것이면 적던 것까지 새로 시작해요.
  private(set) var directory: Feed<Directory>
  /// 나를 기다리는 일이에요. 로그아웃하거나 다른 사람이 들어오면 새로 만들어요.
  private(set) var notices: NoticeWatch
  let server: Server
  let live: Live
  let errand: Errand<Deed> = .init()
  /// 로그인이 살아 있을 때 마쳐야 하는 일이에요. 로그아웃하기 전에 기다려요.
  @ObservationIgnored var beforeSignOut: @MainActor () async -> Void = {}

  /// `directory`를 보던 사람이에요. 로그인이 풀려도 남아요.
  @ObservationIgnored private var owner: String?
  @ObservationIgnored private var followers = 0 {
    didSet { connect() }
  }

  @ObservationIgnored private var isConnecting = false
  @ObservationIgnored private var isOutdated = false
  @ObservationIgnored private var following: Task<Void, Never>?

  /// 로그인한 사람이에요.
  var me: Components.Schemas.MeDto? {
    visit?.me?.value1
  }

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

  /// 서버가 답할 때까지 누가 쓰는지 물어요. 앱이 오래됐다고 하면 더 묻지 않아요.
  func enter() async {
    while visit == nil, !Task.isCancelled {
      await refresh()
      if isOutdated {
        return
      }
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

  /// `browser`는 주소를 열고, 로그인을 마치고 돌아온 주소를 돌려줘요. 마치지 않고 브라우저를 닫으면 까닭을 남기지 않아요.
  func signIn(through browser: @MainActor (URL) async throws -> URL) async {
    await errand.run(.signIn) {
      let signIn = SignIn()
      let returned: URL
      do {
        returned = try await browser(signIn.start(on: server.url))
      } catch ASWebAuthenticationSessionError.canceledLogin {
        return
      }
      let form = try Components.Schemas.SignInFormDto(
        code: SignIn.code(in: returned),
        verifier: signIn.verifier,
      )
      visit = try await server.client.postSession(body: .json(form)).created.body.json
    }
  }

  func signOut() async {
    await errand.run(.signOut) {
      await beforeSignOut()
      _ = try await server.client.deleteSession().noContent
      visit = try await server.client.getSession().ok.body.json
    }
  }

  /// 내 이름을 바꿔요. 바꿨으면 참이에요.
  func introduce(name: String) async -> Bool {
    await errand.run(.introduce) {
      visit = try await server.client.putAccount(body: .json(.init(name: name))).ok.body.json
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

  /// 함께 만들어진 첫 워크스페이스의 id를 돌려줘요. 만들지 못했으면 답이 없어요.
  func makeOrganization(named name: String) async -> String? {
    var made: String?
    await errand.run(.makeOrganization) {
      made = try await server.client.postOrganization(body: .json(.init(name: name)))
        .created.body.json.workspace
      await directory.refresh()
    }
    return made
  }

  /// 만든 워크스페이스의 id를 돌려줘요. 만들지 못했으면 답이 없어요.
  func makeWorkspace(named name: String, in organization: String) async -> String? {
    var made: String?
    await errand.run(.makeWorkspace) {
      let form = Components.Schemas.WorkspaceFormDto(name: name, organization: organization)
      made = try await server.client.postWorkspace(body: .json(form)).created.body.json.id
      await directory.refresh()
    }
    return made
  }

  private func connect() {
    let isSignedOut = visit != nil && me == nil
    let isNeeded = followers > 0 && !isSignedOut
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
      isOutdated = error.isOutdated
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
