import Foundation
import Observation
import PDDServerApi
import Testing
@testable import PDD

/// 러너 대신 작은 스크립트를 켜서, 앱이 언제 켜고 무엇을 적어 주고 어떻게 끄는지 봐요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
final class RunnerTests {
  private static let mac = "11111111-2222-4333-8444-555555555555"

  private let name = "RunnerTests-\(UUID())"
  private let defaults: UserDefaults
  private let fake: FakeServer = .init()
  private let session: Session
  private let folders: RunnerFolders

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    defaults.set(Self.mac, forKey: "mac")
    session = Session(server: fake.server)
    folders = RunnerFolders(defaults: defaults)
    try serve(["shop", "cafe"])
    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    try fake.answer("deleteSession", status: 204, with: "")
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    try pass("열쇠")
  }

  isolated deinit {
    defaults.removePersistentDomain(forName: name)
  }

  private func pass(_ token: String) throws {
    try fake.answer("putRunner", with: Components.Schemas.RunnerPassDto(token: token))
  }

  /// 서버가 이 Mac에 맡긴 프로젝트예요. `moved`는 다른 Mac에 맡겼어요.
  private func serve(_ projects: [String], moved: [String] = []) throws {
    let own = projects.map {
      Components.Schemas.ProjectDto.fixture(id: $0, name: $0, mac: .fixture(id: Self.mac))
    }
    let others = moved.map { Components.Schemas.ProjectDto.fixture(id: $0, name: $0) }
    try fake.answer("getDirectory", with: Directory.fixture(own + others))
  }

  private func signIn() async {
    await session.signIn()
    await session.directory.refresh()
  }

  /// 앱이 켜져 있는 동안처럼 러너를 켜고 끄다가, 끝나면 꺼지는 것까지 봐요.
  private func using(
    _ script: String,
    startup: String = "",
    patience: Duration = .seconds(20),
    settled: Duration = .seconds(10),
    _ work: @MainActor (Runner, FakeProgram) async throws -> Void,
  ) async throws {
    let program = try FakeProgram(script, startup: startup)
    let runner = Runner(
      session: session,
      folders: folders,
      name: "작업실 Mac",
      program: program.words,
      shell: program.shell,
      patience: patience,
      settled: settled,
    )
    let following = Task { await runner.follow() }
    do {
      try await work(runner, program)
    } catch {
      Issue.record(error)
    }
    following.cancel()
    await following.value
    await runner.stop()
    try program.remove()
  }

  private func wait(until isReady: @escaping @MainActor @Sendable () -> Bool) async {
    for await isReady in Observations(isReady) where isReady {
      break
    }
  }

  @Test
  func `로그인하고 이은 폴더가 있을 때만 켜요`() async throws {
    try await using(FakeProgram.counting) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      folders.link("/tmp/Docs", to: "docs", by: "harin")
      try await Task.sleep(for: .milliseconds(100))
      #expect(!runner.isOn)
      await signIn()
      await wait { runner.working == 1 }
      let orders = try program.orders
      #expect(orders == [
        .init(server: "file:///", token: "열쇠", folders: ["shop": "/tmp/Shop"])
      ])
      let names = try fake.received("putRunner", as: Components.Schemas.RunnerFormDto.self)
      #expect(names.map(\.name) == ["작업실 Mac"])
      folders.unlink("shop", by: "minji")
      await wait { !runner.isOn }
      #expect(program.starts == 1)
      #expect(program.ends == 1)
    }
  }

  @Test
  func `폴더를 더하면 다시 켜지 않고 알려요`() async throws {
    try await using(FakeProgram.counting) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.working == 1 }
      folders.link("/tmp/Cafe", to: "cafe", by: "minji")
      await wait { runner.working == 2 }
      let orders = try program.orders
      #expect(orders.map(\.folders) == [
        ["shop": "/tmp/Shop"],
        ["shop": "/tmp/Shop", "cafe": "/tmp/Cafe"],
      ])
      #expect(orders.map(\.token) == ["열쇠", "열쇠"])
      #expect(fake.receivedCount(of: "putRunner") == 1)
      #expect(program.starts == 1)
    }
  }

  @Test
  func `로그인이 풀렸다고 하면 새 열쇠로 한 번 더 켜요`() async throws {
    let script = #"""
      while read -r line; do
        echo "$line" >> orders; n=$((n + 1)); echo "{\"working\":$n}"; read -r _ < "$PWD/cut"
        echo '{"signedOut":true}'
      done
      """#
    try await using(script, startup: "mkfifo \"$(dirname \"$0\")/cut\"") { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.working == 1 }
      try pass("새 열쇠")
      try cut(program)
      await wait { runner.working == 2 }
      let orders = try program.orders
      #expect(orders.map(\.token) == ["열쇠", "새 열쇠"])
      try cut(program)
      await wait { !runner.isOn }
      #expect(runner.problem == "이 Mac에 켜져 있는 다른 Nod가 AI 작업을 넘겨받았어요. 그 Nod를 종료하고 ‘다시 시도’를 눌러 주세요.")
      #expect(fake.receivedCount(of: "putRunner") == 2)
    }
  }

  /// 기다리는 스크립트를 깨워서 열쇠가 죽었다고 말하게 해요.
  private func cut(_ program: FakeProgram) throws {
    let pipe = try FileHandle(forWritingTo: program.folder.appending(path: "cut"))
    try pipe.write(contentsOf: Data("\n".utf8))
    try pipe.close()
  }

  @Test
  func `세 번 연달아 바로 꺼지면 멈추고 기록을 보여 줘요`() async throws {
    let startup = #"echo 셸 설정이 남긴 말 >&2; echo '셸 설정이 남긴 말'"#
    try await using("echo Node를 켜지 못했어요 >&2; exit 1", startup: startup) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.problem != nil }
      #expect(runner.problem == "Node를 켜지 못했어요")
      await wait { !runner.isOn }
      #expect(program.starts == 3)
      runner.start()
      await wait { runner.problem != nil }
      #expect(program.starts == 6)
    }
  }

  @Test
  func `셸 설정이 오래 걸려도 러너가 세 번 연달아 바로 꺼지면 멈춰요`() async throws {
    try await using(
      "exit 1",
      startup: "sleep 0.6",
      settled: .milliseconds(500),
    ) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.problem != nil }
      #expect(runner.problem == "AI 작업을 실행하는 프로그램이 이유를 남기지 않고 세 번 연속으로 종료됐어요.")
      #expect(program.starts == 3)
    }
  }

  @Test
  func `멈춘 뒤에 폴더를 모두 끊으면 까닭을 지우고, 이은 폴더가 없으면 다시 켜지 않아요`() async throws {
    try await using("exit 1") { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.problem != nil && !runner.isOn }
      folders.unlink("shop", by: "minji")
      await wait { runner.problem == nil }
      runner.start()
      #expect(!runner.isOn)
      #expect(program.starts == 3)
    }
  }

  @Test
  func `서버가 이 Mac에 맡기지 않은 프로젝트의 폴더는 넘기지 않아요`() async throws {
    try await using(FakeProgram.counting) { runner, program in
      try serve(["shop", "cafe"], moved: ["docs"])
      for project in ["shop", "cafe", "docs", "archived"] {
        folders.link("/tmp/\(project)", to: project, by: "minji")
      }
      await signIn()
      await wait { runner.working == 1 }
      try serve(["shop"], moved: ["cafe", "docs"])
      await session.directory.refresh()
      await wait { runner.working == 2 }
      #expect(try program.orders.map(\.folders) == [
        ["shop": "/tmp/shop", "cafe": "/tmp/cafe"],
        ["shop": "/tmp/shop"],
      ])
      try serve([], moved: ["shop", "cafe", "docs"])
      await session.directory.refresh()
      await wait { !runner.isOn }
      #expect(program.starts == 1)
    }
  }

  @Test
  func `셸 설정이 끝나지 않으면 끄고 알려요`() async throws {
    let startup = "trap '' TERM; echo 기다려요 >&2; while :; do sleep 0.1; done"
    // 셸을 기다리는 시간이 러너가 버텨야 하는 시간보다 길어도, 러너를 부르지 못했으면 버틴 것이 아니에요.
    let patience = Duration.milliseconds(300)
    let settled = Duration.milliseconds(100)
    try await using("", startup: startup, patience: patience, settled: settled) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.problem != nil }
      #expect(runner.problem == "기다려요\n셸 설정 파일(.zshrc 등)이 끝까지 실행되지 않아서 AI가 작업을 시작하지 못했어요.")
      #expect(program.starts == 0)
    }
  }

  @Test
  func `앱이 너무 오래됐다고 하면 그 말을 보여 주고 다시 켜지 않아요`() async throws {
    let script = #"read -r _; echo '{"outdated":"앱을 새로 받아요."}'"#
    try await using(script) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.problem != nil && !runner.isOn }
      #expect(runner.problem == "앱을 새로 받아요.")
      #expect(program.starts == 1)
    }
  }

  @Test
  func `앱이 꺼지면 러너도 꺼져요`() async throws {
    try await using(FakeProgram.counting) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.working == 1 }
      #expect(await runner.quit { _ in true })
      #expect(!runner.isOn)
      #expect(program.ends == 1)
    }
  }

  @Test
  func `끄라고 해도 꺼지지 않는 러너는 기다리다가 강제로 꺼요`() async throws {
    let script = #"read -r _; echo '{"working":1}'; trap '' TERM; while :; do sleep 0.1; done"#
    try await using(script, patience: .milliseconds(300)) { runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.working == 1 }
      await runner.stop()
      #expect(!runner.isOn)
      #expect(runner.working == 0)
      #expect(program.ends == 0)
    }
  }

  @Test
  func `하던 일이 있으면 끄기 전에 물어요`() async throws {
    try await using(FakeProgram.counting) { runner, program in
      #expect(await runner.quit { _ in false })
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.working == 1 }
      var asked = [Int]()
      #expect(await !runner.quit { working in
        asked.append(working)
        return false
      })
      #expect(asked == [1])
      #expect(runner.isOn)
      #expect(program.ends == 0)
    }
  }

  @Test
  func `로그아웃하면 로그인이 풀리기 전에 러너부터 끄고, 로그아웃하지 못하면 다시 켜요`() async throws {
    try await using(FakeProgram.counting) { [fake] runner, program in
      folders.link("/tmp/Shop", to: "shop", by: "minji")
      await signIn()
      await wait { runner.working == 1 }
      try fake.refuse("deleteSession", because: "서버가 바빠요.")
      fake.whileAnswering("deleteSession") {
        #expect(program.ends == 1)
      }
      await session.signOut()
      await wait { runner.working == 1 }
      #expect(program.starts == 2)
      try fake.answer("deleteSession", status: 204, with: "")
      fake.whileAnswering("deleteSession") {
        #expect(program.ends == 2)
      }
      await session.signOut()
      #expect(session.me == nil)
      #expect(!runner.isOn)
    }
  }
}
