#if os(macOS)
import Darwin
import Foundation
import Observation
import OpenAPIRuntime
import PDDServerApi
import SystemConfiguration

/// 앱에 든 러너를 켜고 꺼요. 러너는 서버에 할 일을 묻고, 이 Mac에 이은 폴더에서 AI에게 일을 시켜요.
///
/// 로그인한 사람이 이은 폴더 가운데 이 Mac이 맡은 것이 있는 동안 켜 둬요. 창을 닫아도 하던 일은 이어지고, 앱이 꺼지면 함께 꺼져요.
@MainActor
@Observable
final class Runner {
  /// 러너의 표준 입력에 한 줄로 적어 주는 것이에요.
  private struct Order: Encodable {
    let server: URL
    let token: String
    /// 프로젝트의 id에서 그 앱의 폴더로 가요.
    let folders: [String: String]
  }

  /// 러너가 표준 출력에 한 줄로 알리는 것이에요. 한 줄에 하나만 있어요.
  private struct News: Decodable {
    let working: Int?
    let signedOut: Bool?
    let outdated: String?
  }

  private struct Wanted: Equatable {
    let person: String
    let folders: [String: String]
  }

  /// 셸이 설정을 다 읽고 러너를 부르기 직전에 찍는 줄이에요. 그 앞은 셸 설정이 남긴 말이라 러너가 꺼진 까닭으로 보여 주지 않고, 셸 설정이 읽어 버리지 않게 열쇠도 그 뒤에 적어 줘요.
  private nonisolated static let handover = "pdd:run"

  /// 이 Mac에서 하고 있는 일의 수예요.
  private(set) var working = 0
  /// 그만 켠 까닭이에요. 세 번 이어서 꺼졌으면 러너가 마지막에 남긴 말이에요.
  private(set) var problem: String?
  /// 켜 두지 않았으면 없어요.
  private var running: Task<Void, Never>?

  let session: Session
  let folders: RunnerFolders
  /// 러너를 부르는 말이에요.
  @ObservationIgnored let program: [String]
  @ObservationIgnored private let shell: [String]
  @ObservationIgnored private let name: String
  /// 셸이 러너를 부르거나, 끄라고 한 러너가 꺼지기를 기다리는 시간이에요. 러너는 하던 일을 거두는 데 10초까지 써요.
  @ObservationIgnored private let patience: Duration
  /// 러너가 세 번 이어서 이만큼 버티지 못하면 그만 켜요. 셸 설정에 걸린 시간은 세지 않아요.
  @ObservationIgnored private let settled: Duration
  @ObservationIgnored private var process: Process?
  @ObservationIgnored private var input: FileHandle?
  /// 셸이 러너에 자리를 넘긴 때예요. 그때부터 적는 것은 러너가 읽어요.
  @ObservationIgnored private var began: ContinuousClock.Instant?
  @ObservationIgnored private var telling: Task<Void, Never>?
  @ObservationIgnored private var log: [String] = []
  @ObservationIgnored private var admission: Task<String, any Error>?
  /// 켠 뒤로 열쇠를 새로 받은 적이 있는지예요.
  @ObservationIgnored private var hasRenewed = false

  init(
    session: Session,
    folders: RunnerFolders = .init(),
    name: String = SCDynamicStoreCopyComputerName(nil, nil) as String? ?? "Mac",
    program: [String] = Runner.bundled(),
    shell: [String] = Runner.loginShell,
    patience: Duration = .seconds(20),
    settled: Duration = .seconds(10),
  ) {
    self.session = session
    self.folders = folders
    self.name = name
    self.program = program
    self.shell = shell
    self.patience = patience
    self.settled = settled
    session.beforeSignOut = { [weak self] in await self?.stop() }
  }

  var isOn: Bool {
    running != nil
  }

  /// 로그인하지 않았거나 로그아웃하고 있으면 없어요.
  private var wanted: Wanted? {
    guard let person = session.me?.id, session.errand.running != .signOut else { return nil }
    return Wanted(person: person, folders: served)
  }

  /// 앱이 켜져 있는 동안, 누가 로그인했고 이 Mac이 어느 폴더를 맡았는지에 맞춰 켜고 꺼요.
  func follow() async {
    var last: Wanted?
    for await wanted in Observations({ self.wanted }) {
      if wanted?.person != last?.person {
        await stop()
      }
      let isChanged = wanted != last
      last = wanted
      guard let wanted, !wanted.folders.isEmpty else {
        await stop()
        problem = nil
        continue
      }
      if isOn {
        if isChanged {
          tell()
        }
      } else if isChanged || problem == nil {
        start()
      }
    }
  }

  /// 이미 켜 두었거나 일할 폴더가 없으면 아무것도 하지 않아요.
  func start() {
    guard running == nil, wanted?.folders.isEmpty == false else { return }
    problem = nil
    hasRenewed = false
    running = Task {
      await run()
      running = nil
    }
  }

  /// 하던 일을 거두고 꺼질 때까지 기다려요. 제때 꺼지지 않으면 강제로 꺼요.
  func stop() async {
    admission = nil
    guard let running else { return }
    running.cancel()
    try? input?.close()
    let killing = Task {
      try await Task.sleep(for: patience)
      killProcess()
    }
    await running.value
    killing.cancel()
  }

  /// 앱을 끄기 전에 불러요. 하던 일이 있으면 먼저 묻고, 그대로 두겠다고 하면 거짓이에요.
  func quit(ifAllowed allows: (_ working: Int) -> Bool) async -> Bool {
    guard working == 0 || allows(working) else { return false }
    await stop()
    return true
  }

  /// 서버에 이 Mac을 알리고 열쇠를 받아요. 다시 알리면 러너가 쓰던 열쇠가 죽어서, 받아 둔 것이 있으면 그대로 써요.
  func admit() async throws -> String {
    let admission = admission ?? Task<String, any Error> { [
      client = session.server.client,
      mac = folders.mac,
      name,
    ] in
      try await within(.seconds(10)) {
        try await client.putRunner(path: .init(id: mac), body: .json(.init(name: name)))
          .ok.body.json.token
      }
    }
    self.admission = admission
    do {
      return try await admission.value
    } catch {
      self.admission = nil
      throw error
    }
  }

  /// 켜기를 포기하거나 끄라고 할 때까지 돌아요.
  private func run() async {
    var misses = 0
    while !Task.isCancelled, problem == nil {
      let lived = await serve()
      guard !Task.isCancelled, problem == nil else { return }
      misses = lived < settled ? misses + 1 : 0
      if misses == 3 {
        problem = log.isEmpty
          ? "AI 작업을 실행하는 프로그램이 이유를 남기지 않고 세 번 연속으로 종료됐어요."
          : log.joined(separator: "\n")
        return
      }
      try? await Task.sleep(for: .milliseconds(500 * misses))
    }
  }

  /// 켠 러너가 꺼지면 얼마나 버텼는지 돌려줘요. 셸이 러너를 부르지 못했으면 0이에요.
  private func serve() async -> Duration {
    log = []
    let output = Pipe()
    let errors = Pipe()
    guard let ended = launch(output, errors) else { return .zero }
    let waiting = Task {
      try await Task.sleep(for: patience)
      log.append("셸 설정 파일(.zshrc 등)이 끝까지 실행되지 않아서 AI가 작업을 시작하지 못했어요.")
      // 대화형 셸은 SIGTERM을 듣지 않아요.
      killProcess()
    }
    let logging = Task {
      for await line in errors.fileHandleForReading.incoming.lines {
        if line == Self.handover {
          waiting.cancel()
          log = []
          began = .now
          tell()
        } else {
          log = (log + [line]).suffix(20)
        }
      }
    }
    let hearing = Task {
      for await line in output.fileHandleForReading.incoming.lines {
        // 셸 설정이 남긴 말도 섞여 들어와요.
        if let news = try? JSONDecoder().decode(News.self, from: Data(line.utf8)) {
          hear(news)
        }
      }
    }
    // 끄라고 해도 정말 꺼질 때까지 기다려요. 취소는 `Task` 안으로 전해지지 않아요.
    await Task { for await _ in ended {} }.value
    let lived = began.map { .now - $0 } ?? .zero
    waiting.cancel()
    // 셸 설정이 띄워 둔 프로그램이 출력을 계속 쥐고 있을 수 있어서, 남은 말은 잠깐만 더 읽어요.
    try? await Task.sleep(for: .milliseconds(200))
    logging.cancel()
    hearing.cancel()
    await logging.value
    await hearing.value
    telling?.cancel()
    began = nil
    input = nil
    process = nil
    working = 0
    return lived
  }

  /// 셸에서 러너를 켜요. 돌려준 것은 러너가 꺼지면 끝나요. 켜지 못했으면 까닭을 남기고 아무것도 돌려주지 않아요.
  private func launch(_ output: Pipe, _ errors: Pipe) -> AsyncStream<Void>? {
    let process = Process()
    let input = Pipe()
    let words = shell + [Self.script(for: program)]
    process.executableURL = URL(filePath: words[0])
    process.arguments = Array(words.dropFirst())
    process.currentDirectoryURL = .homeDirectory
    process.standardInput = input
    process.standardOutput = output
    process.standardError = errors
    let (ended, ending) = AsyncStream<Void>.makeStream()
    process.terminationHandler = { _ in ending.finish() }
    do { try process.run() } catch {
      log = [error.localizedDescription]
      return nil
    }
    // 막 꺼진 러너에 적으면 앱까지 꺼져요.
    _ = fcntl(input.fileHandleForWriting.fileDescriptor, F_SETNOSIGPIPE, 1)
    self.process = process
    self.input = input.fileHandleForWriting
    return ended
  }

  private func hear(_ news: News) {
    if let working = news.working {
      self.working = working
    }
    if news.signedOut == true {
      admission = nil
      if hasRenewed {
        giveUp(because: "이 Mac에 켜져 있는 다른 Nod가 AI 작업을 넘겨받았어요. 그 Nod를 종료하고 ‘다시 시도’를 눌러 주세요.")
      } else {
        hasRenewed = true
        tell()
      }
    }
    if let outdated = news.outdated {
      giveUp(because: outdated)
    }
  }

  /// 열쇠와 이은 폴더를 러너에 적어 줘요. 서버가 답하지 않으면 답할 때까지 다시 물어요.
  private func tell() {
    guard began != nil else { return }
    telling?.cancel()
    telling = Task {
      while !Task.isCancelled {
        do {
          let token = try await admit()
          guard !Task.isCancelled, let wanted else { return }
          let order = Order(server: session.server.url, token: token, folders: wanted.folders)
          try input?.write(contentsOf: JSONEncoder().encode(order) + Data("\n".utf8))
          return
        } catch where error.isOutdated {
          giveUp(because: error.reason)
          return
        } catch {
          try? await Task.sleep(for: .seconds(2))
        }
      }
    }
  }

  private func giveUp(because reason: String) {
    problem = reason
    try? input?.close()
  }

  private func killProcess() {
    if let process {
      kill(process.processIdentifier, SIGKILL)
    }
  }

  /// 실행할 때 `-copies <폴더>`를 주면 구현하는 사본을 `~/.pdd/copies` 대신 거기에 둬요.
  private nonisolated static func bundled() -> [String] {
    let runner = Bundle.main.bundleURL.appending(path: "Contents/Resources/runner/node")
    let copies = UserDefaults.standard.string(forKey: "copies").map { ["--copies", $0] } ?? []
    return ["node", "main.mjs"].map { runner.appending(path: $0).path(percentEncoded: false) }
      + copies
  }

  /// 터미널에서 띄운 것처럼 돌도록 로그인 셸에서 켜요. 에이전트와 앱의 도구를 셸 설정이 찾아 줘요.
  private nonisolated static var loginShell: [String] {
    [ProcessInfo.processInfo.environment["SHELL"] ?? "/bin/zsh", "-ilc"]
  }

  private static func script(for program: [String]) -> String {
    let quoted = program.map { "'\($0.replacing("'", with: "'\\''"))'" }
    return "echo \(handover) >&2; exec \(quoted.joined(separator: " "))"
  }
}
#endif
