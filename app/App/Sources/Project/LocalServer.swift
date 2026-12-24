#if os(macOS)
import Darwin
import Foundation
import Observation
import OpenAPIRuntime
import OpenAPIURLSession
import PDDServerApi

/// 앱에 든 서버를 이 Mac에 하나 띄우고, 꺼지면 다시 띄워요. 창을 닫아도 에이전트가 하던 일은 이어지고, 앱이 꺼지면 함께 꺼져요.
@MainActor
@Observable
final class LocalServer: NearbyHost {
  private struct Announcement: Decodable {
    let pdd: URL
    /// 서버를 띄운 사람만 할 수 있는 일에 보내는 열쇠예요.
    let key: String
  }

  /// 세 번 이어서 이만큼 버티지 못하면 그만 띄워요.
  private static let settled: Duration = .seconds(10)
  private static let nearbyPortKey = "nearbyPort"
  /// 셸이 설정을 다 읽고 서버를 부르기 직전에 찍는 줄이에요. 그 앞은 셸 설정이 남긴 말이라 서버가 꺼진 까닭으로 보여 주지 않아요.
  nonisolated static let handover = "pdd:serve"

  /// 다시 띄우는 동안에도 그대로 둬요. 같은 주소로 다시 떠서 창은 이어지기만 기다리면 돼요.
  private(set) var server: Server?
  /// 띄우지 못한 까닭이에요. 서버가 마지막에 남긴 말이에요.
  private(set) var problem: String?
  /// 앱이 꺼지면 함께 꺼지는지예요. 터미널에서 띄워 둔 서버에 붙었으면 아니에요.
  private(set) var isOwned = false
  private(set) var isOpenNearby: Bool
  private(set) var isUp = false
  private var announcement: NearbyAnnouncement?

  @ObservationIgnored private let command: (_ host: String, _ port: UInt16) -> [String]
  @ObservationIgnored private let patience: Duration
  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private let announce: @MainActor (_ mac: String, _ port: UInt16)
    -> NearbyAnnouncement?
  @ObservationIgnored private let transport: any ClientTransport
  /// 띄우고 있지 않으면 없어요.
  @ObservationIgnored private var running: Task<Void, Never>?
  /// 0이면 서버가 빈 포트를 골라요.
  @ObservationIgnored private var port: UInt16
  /// 떠 있는 서버의 표준 입력이에요. 서버는 이 입력이 닫히면 하던 일을 거두고 꺼져요.
  @ObservationIgnored private var input: Pipe?
  @ObservationIgnored private var log: [String] = []

  init(
    command: @escaping (_ host: String, _ port: UInt16) -> [String] = LocalServer.bundled,
    patience: Duration = .seconds(20),
    defaults: UserDefaults = .standard,
    announce: @escaping @MainActor (_ mac: String, _ port: UInt16)
      -> NearbyAnnouncement? = NearbyAnnouncement.init,
    transport: any ClientTransport = URLSessionTransport(),
  ) {
    self.command = command
    self.patience = patience
    self.defaults = defaults
    self.announce = announce
    self.transport = transport
    let nearbyPort = defaults.object(forKey: Self.nearbyPortKey) as? UInt16
    isOpenNearby = nearbyPort != nil
    port = nearbyPort ?? 0
  }

  var isHiddenNearby: Bool {
    announcement?.isBlocked == true
  }

  var nearbyAddresses: [String] {
    ThisMac.hosts.map { "http://\($0):\(port)" }
  }

  var workCount: Int {
    get async {
      guard isOwned, let server else { return 0 }
      return await (try? Int(server.client.getWorkCount().ok.body.json.count)) ?? 0
    }
  }

  func open(nearby: Bool) {
    isOpenNearby = nearby
    keepNearbyPort(nearby ? port : nil)
    isUp = false
    try? input?.fileHandleForWriting.close()
    input = nil
  }

  /// 이미 띄우고 있으면 아무것도 하지 않아요.
  func start() {
    guard running == nil else { return }
    problem = nil
    running = Task {
      await run()
      running = nil
    }
  }

  /// 앱의 저장소 폴더를 맡기고 그 프로젝트의 id를 돌려줘요. 서버가 떠 있지 않으면 띄우고 기다려요.
  func add(_ folder: URL, in workspace: String?) async throws -> String {
    start()
    for await (server, problem) in Observations({ (self.isUp ? self.server : nil, self.problem) }) {
      if let problem {
        throw ServerRefusal(errorDescription: problem)
      }
      if let server {
        let form = Components.Schemas.FolderFormDto(
          folder: folder.path(percentEncoded: false),
          workspace: workspace,
        )
        return try await server.client.postProject(body: .json(form)).created.body.json.id
      }
    }
    throw CancellationError()
  }

  /// 띄우는 것을 포기할 때까지 돌아요.
  private func run() async {
    var misses = 0
    while true {
      if misses == 2 {
        // 앱을 끈 사이에 다른 프로그램이 그 포트를 쓰기 시작했을 수 있어요.
        port = 0
      }
      let lived = await ContinuousClock().measure { await serve() }
      let isAsked = input == nil
      misses = lived < Self.settled && !isAsked ? misses + 1 : 0
      if misses == 3 {
        problem = log.isEmpty ? "서버가 아무 말 없이 꺼졌어요." : log.joined(separator: "\n")
        return
      }
      try? await Task.sleep(for: .milliseconds(500 * misses))
    }
  }

  /// 띄운 서버가 꺼지면 돌아와요. 이미 떠 있는 서버에 붙었으면 그 서버가 꺼질 때예요.
  private func serve() async {
    log = []
    let process = Process()
    let output = Pipe()
    let input = Pipe()
    let words = command(isOpenNearby ? "::" : "127.0.0.1", port)
    process.executableURL = URL(filePath: words[0])
    process.arguments = Array(words.dropFirst())
    process.currentDirectoryURL = .homeDirectory
    process.standardInput = input
    process.standardOutput = output
    process.standardError = output
    let (ended, ending) = AsyncStream<Void>.makeStream()
    process.terminationHandler = { _ in ending.finish() }
    self.input = input
    do { try process.run() } catch {
      log = [error.localizedDescription]
      return
    }

    isOwned = true
    let waiting = Task {
      try await Task.sleep(for: patience)
      log.append("서버가 뜨지 않아서 껐어요.")
      // 대화형 셸은 SIGTERM을 듣지 않아요.
      kill(process.processIdentifier, SIGKILL)
    }
    let reading = Task {
      for await line in output.fileHandleForReading.incoming.lines {
        if let announced = try? JSONDecoder().decode(Announcement.self, from: Data(line.utf8)) {
          waiting.cancel()
          connect(to: announced)
          await announceNearby()
        } else {
          log = line == Self.handover ? [] : (log + [line]).suffix(20)
        }
      }
    }
    for await _ in ended {}
    waiting.cancel()
    // 셸 설정이 띄워 둔 프로그램이 출력을 계속 쥐고 있을 수 있어서, 남은 말은 잠깐만 더 읽어요.
    try? await Task.sleep(for: .milliseconds(200))
    reading.cancel()
    await reading.value
    announcement = nil

    while process.terminationStatus == 0, isUp, await answers() {
      isOwned = false
      try? await Task.sleep(for: .seconds(3))
    }
    isUp = false
  }

  private func connect(to announced: Announcement) {
    // 서버는 뜰 때마다 열쇠를 새로 만들어요. 열쇠를 받지 않으면 같은 포트에 다시 뜬 것이라 새 열쇠를 받으러 가요.
    server = Server(url: announced.pdd, key: announced.key, transport: transport) { [weak self] in
      Task { @MainActor in self?.isUp = false }
    }
    isUp = true
    port = announced.pdd.port.map(UInt16.init) ?? 0
    if isOpenNearby {
      keepNearbyPort(port)
    }
  }

  /// 로그인 화면에 나오는 이름과 같게, 서버가 말하는 이름으로 알려요.
  private func announceNearby() async {
    guard
      isOpenNearby,
      let visit = try? await server?.client.getSession().ok.body.json
    else { return }
    announcement = announce(visit.server, port)
  }

  private func answers() async -> Bool {
    guard let server, await (try? server.client.getSession()) != nil else { return false }
    // 답은 버리고, 아직 같은 열쇠를 받는지만 봐요.
    _ = try? await server.client.getWorkCount()
    return isUp
  }

  /// 다시 띄워도 다른 기기가 같은 주소로 붙게 포트를 남겨요. 열지 않으면 지워요.
  private func keepNearbyPort(_ port: UInt16?) {
    defaults.set(port, forKey: Self.nearbyPortKey)
  }

  /// 터미널에서 띄운 것처럼 돌도록 로그인 셸에서 띄워요. 에이전트와 앱의 도구를 셸 설정이 찾아 줘요.
  private nonisolated static func bundled(host: String, port: UInt16) -> [String] {
    let node = Bundle.main.bundleURL.appending(path: "Contents/Resources/server/node")
    let quoted = [node.appending(path: "node"), node.appending(path: "main.mjs")]
      .map { "'\($0.path(percentEncoded: false).replacing("'", with: "'\\''"))'" }
      .joined(separator: " ")
    return [
      ProcessInfo.processInfo.environment["SHELL"] ?? "/bin/zsh",
      "-ilc",
      "echo \(handover); exec \(quoted) serve --attached --host \(host) --port \(port)",
    ]
  }
}
#endif
