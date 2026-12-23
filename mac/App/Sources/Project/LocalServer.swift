import Darwin
import Foundation
import Observation
import PDDApi

/// 앱에 든 서버를 프로젝트 폴더에서 띄우고, 꺼지면 다시 띄워요. 앱이 꺼지면 함께 꺼져요.
@MainActor
@Observable
final class LocalServer {
  private struct Announcement: Decodable {
    let pdd: URL
  }

  /// 세 번 이어서 이만큼 버티지 못하면 그만 띄워요.
  private static let settled: Duration = .seconds(10)

  /// 다시 띄우는 동안에도 그대로 둬요. 같은 주소로 다시 떠서 창은 이어지기만 기다리면 돼요.
  private(set) var url: URL?
  /// 띄우지 못한 까닭이에요. 서버가 마지막에 남긴 말이에요.
  private(set) var problem: String?
  /// 앱이 꺼지면 함께 꺼지는지예요. 터미널에서 띄워 둔 서버에 붙었으면 아니에요.
  private(set) var isOwned = false

  @ObservationIgnored private let folder: URL
  @ObservationIgnored private let command: (_ port: Int) -> [String]
  @ObservationIgnored private let patience: Duration
  @ObservationIgnored private var log: [String] = []
  @ObservationIgnored private var isAnnounced = false

  init(
    folder: URL,
    command: @escaping (_ port: Int) -> [String] = LocalServer.bundled,
    patience: Duration = .seconds(20),
  ) {
    self.folder = folder
    self.command = command
    self.patience = patience
  }

  /// 띄우는 것을 포기하거나 취소될 때까지 돌아요.
  func run() async {
    problem = nil
    var misses = 0
    while !Task.isCancelled {
      let lived = await ContinuousClock().measure { await serve() }
      misses = lived < Self.settled ? misses + 1 : 0
      if misses == 3 {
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
    let words = command(url?.port ?? 0)
    process.executableURL = URL(filePath: words[0])
    process.arguments = Array(words.dropFirst())
    process.currentDirectoryURL = folder
    // 서버는 이 입력이 닫히면 앱이 꺼진 것으로 알고 함께 꺼져요.
    process.standardInput = Pipe()
    process.standardOutput = output
    process.standardError = output
    let (ended, ending) = AsyncStream<Void>.makeStream()
    process.terminationHandler = { _ in ending.finish() }
    do { try process.run() } catch {
      log = [error.localizedDescription]
      return
    }

    isOwned = true
    let reading = Task {
      for await line in output.fileHandleForReading.incoming.lines {
        if let announced = try? JSONDecoder().decode(Announcement.self, from: Data(line.utf8)) {
          url = announced.pdd
          isAnnounced = true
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
    isOwned = false
    waiting.cancel()
    // 셸 설정이 띄워 둔 프로그램이 출력을 계속 쥐고 있을 수 있어서, 남은 말은 잠깐만 더 읽어요.
    try? await Task.sleep(for: .milliseconds(200))
    reading.cancel()
    // 취소되면 서버는 아직 돌고 있어요. 여기서 돌아가면 서버의 입력이 닫혀서 함께 꺼져요.
    guard !Task.isCancelled else { return }

    while process.terminationStatus == 0, isAnnounced, await answers() {
      try? await Task.sleep(for: .seconds(3))
    }
  }

  private func answers() async -> Bool {
    guard let url, !Task.isCancelled else { return false }
    return await (try? Server(url: url).client.getSession()) != nil
  }

  /// 터미널에서 띄운 것처럼 돌도록 로그인 셸에서 띄워요. 에이전트와 앱의 도구를 셸 설정이 찾아 줘요.
  private nonisolated static func bundled(port: Int) -> [String] {
    let node = Bundle.main.bundleURL.appending(path: "Contents/Resources/server/node")
    let quoted = [node.appending(path: "node"), node.appending(path: "main.mjs")]
      .map { "'\($0.path(percentEncoded: false).replacing("'", with: "'\\''"))'" }
      .joined(separator: " ")
    return [
      ProcessInfo.processInfo.environment["SHELL"] ?? "/bin/zsh",
      "-ilc",
      "exec \(quoted) serve --attached --port \(port)",
    ]
  }
}
