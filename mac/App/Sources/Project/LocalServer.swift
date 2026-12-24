#if os(macOS)
import Darwin
import Foundation
import Observation
import PDDApi

/// 앱에 든 서버를 프로젝트 폴더에서 띄우고, 꺼지면 다시 띄워요. 앱이 꺼지면 함께 꺼져요.
@MainActor
@Observable
final class LocalServer: NearbyHost {
  private struct Announcement: Decodable {
    let pdd: URL
  }

  /// 세 번 이어서 이만큼 버티지 못하면 그만 띄워요.
  private static let settled: Duration = .seconds(10)
  private static let nearbyPortsKey = "nearbyPorts"

  /// 다시 띄우는 동안에도 그대로 둬요. 같은 주소로 다시 떠서 창은 이어지기만 기다리면 돼요.
  private(set) var url: URL?
  /// 띄우지 못한 까닭이에요. 서버가 마지막에 남긴 말이에요.
  private(set) var problem: String?
  /// 앱이 꺼지면 함께 꺼지는지예요. 터미널에서 띄워 둔 서버에 붙었으면 아니에요.
  private(set) var isOwned = false
  private(set) var isOpenNearby: Bool
  private(set) var isRestarting = false
  private var announcement: NearbyAnnouncement?

  @ObservationIgnored private let folder: URL
  @ObservationIgnored private let command: (_ host: String, _ port: UInt16) -> [String]
  @ObservationIgnored private let patience: Duration
  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private let announce: @MainActor (_ project: String, _ port: UInt16)
    -> NearbyAnnouncement?
  /// 0이면 서버가 빈 포트를 골라요.
  @ObservationIgnored private var port: UInt16
  /// 떠 있는 서버의 표준 입력이에요. 서버는 이 입력이 닫히면 하던 일을 거두고 꺼져요.
  @ObservationIgnored private var input: Pipe?
  @ObservationIgnored private var log: [String] = []
  @ObservationIgnored private var isAnnounced = false

  init(
    folder: URL,
    command: @escaping (_ host: String, _ port: UInt16) -> [String] = LocalServer.bundled,
    patience: Duration = .seconds(20),
    defaults: UserDefaults = .standard,
    announce: @escaping @MainActor (_ project: String, _ port: UInt16)
      -> NearbyAnnouncement? = NearbyAnnouncement.init,
  ) {
    self.folder = folder
    self.command = command
    self.patience = patience
    self.defaults = defaults
    self.announce = announce
    let nearbyPort = Self.nearbyPorts(in: defaults)[folder.absoluteString]
    isOpenNearby = nearbyPort != nil
    port = nearbyPort ?? 0
  }

  var isHiddenNearby: Bool {
    announcement?.isBlocked == true
  }

  var nearbyAddresses: [String] {
    ThisMac.hosts.map { "http://\($0):\(port)" }
  }

  func open(nearby: Bool) {
    isOpenNearby = nearby
    keepNearbyPort(nearby ? port : nil)
    isRestarting = true
    try? input?.fileHandleForWriting.close()
    input = nil
  }

  /// 띄우는 것을 포기하거나 취소될 때까지 돌아요.
  func run() async {
    problem = nil
    var misses = 0
    while !Task.isCancelled {
      if misses == 2 {
        // 앱을 끈 사이에 다른 프로그램이 그 포트를 쓰기 시작했을 수 있어요.
        port = 0
      }
      let lived = await ContinuousClock().measure { await serve() }
      let isAsked = input == nil
      misses = lived < Self.settled && !isAsked ? misses + 1 : 0
      if misses == 3 {
        isRestarting = false
        problem = log.isEmpty ? "서버가 아무 말 없이 꺼졌어요." : log.joined(separator: "\n")
        return
      }
      do { try await Task.sleep(for: .milliseconds(500 * misses)) } catch { return }
    }
  }

  /// 띄운 서버가 꺼지면 돌아와요. 이미 떠 있는 서버에 붙었으면 그 서버가 꺼질 때예요.
  private func serve() async {
    log = []
    isAnnounced = false
    let process = Process()
    let output = Pipe()
    let input = Pipe()
    let words = command(isOpenNearby ? "::" : "127.0.0.1", port)
    process.executableURL = URL(filePath: words[0])
    process.arguments = Array(words.dropFirst())
    process.currentDirectoryURL = folder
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
    let reading = Task {
      for await line in output.fileHandleForReading.incoming.lines {
        if let announced = try? JSONDecoder().decode(Announcement.self, from: Data(line.utf8)) {
          connect(to: announced.pdd)
        } else {
          log = (log + [line]).suffix(20)
        }
      }
    }
    let waiting = Task {
      try await Task.sleep(for: patience)
      if !isAnnounced {
        log.append("서버가 뜨지 않아서 껐어요.")
        // 대화형 셸은 SIGTERM을 듣지 않아요.
        kill(process.processIdentifier, SIGKILL)
      }
    }
    for await _ in ended {}
    announcement = nil
    waiting.cancel()
    // 셸 설정이 띄워 둔 프로그램이 출력을 계속 쥐고 있을 수 있어서, 남은 말은 잠깐만 더 읽어요.
    try? await Task.sleep(for: .milliseconds(200))
    reading.cancel()
    // 취소되면 서버는 아직 돌고 있어요. 여기서 돌아가면 서버의 입력이 닫혀서 함께 꺼져요.
    guard !Task.isCancelled else { return }

    while process.terminationStatus == 0, isAnnounced, await answers() {
      isOwned = false
      try? await Task.sleep(for: .seconds(3))
    }
  }

  private func connect(to address: URL) {
    url = address
    isAnnounced = true
    isRestarting = false
    port = address.port.map(UInt16.init) ?? 0
    if isOpenNearby {
      keepNearbyPort(port)
      announcement = announce(folder.lastPathComponent, port)
    }
  }

  private func answers() async -> Bool {
    guard let url, !Task.isCancelled else { return false }
    return await (try? Server(url: url).client.getSession()) != nil
  }

  /// 다시 띄워도 다른 기기가 같은 주소로 붙게 포트를 남겨요. 열지 않으면 지워요.
  private func keepNearbyPort(_ port: UInt16?) {
    var ports = Self.nearbyPorts(in: defaults)
    ports[folder.absoluteString] = port
    defaults.set(ports, forKey: Self.nearbyPortsKey)
  }

  private static func nearbyPorts(in defaults: UserDefaults) -> [String: UInt16] {
    defaults.dictionary(forKey: nearbyPortsKey) as? [String: UInt16] ?? [:]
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
      "exec \(quoted) serve --attached --host \(host) --port \(port)",
    ]
  }
}
#endif
