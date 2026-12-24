import Foundation
import Observation
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct LocalServerTests {
  private func server(running script: String) -> LocalServer {
    LocalServer(
      folder: URL.temporaryDirectory,
      command: { ["/bin/sh", "-c", script, "server", "\($1)"] },
      patience: .milliseconds(500),
    )
  }

  @Test
  func `셸 설정이 앞에 다른 말을 찍어도 서버가 알린 주소를 찾고, 다시 띄울 때 같은 포트를 써요`() async {
    let server = server(running: """
      echo 안녕하세요; [ $1 = 0 ] && port=4321 || port=$(($1 + 1))
      echo "{\\"pdd\\":\\"http://127.0.0.1:$port\\"}"; [ $1 = 0 ] && exit 1; read -r _
      """)
    async let _: Void = server.run()
    for await url in Observations({ server.url }) where url?.port == 4322 {
      break
    }
    #expect(server.url?.port == 4322)
  }

  @Test
  func `이어서 세 번 꺼지면 그만 띄우고 서버가 남긴 말을 보여 줘요`() async {
    let server = server(running: "echo node를 찾지 못했어요 >&2; exit 1")
    await server.run()
    #expect(server.problem == "node를 찾지 못했어요")
    #expect(server.url == nil)
  }

  @Test
  func `셸이 멈춰서 서버가 뜨지 않으면 끄고 알려요`() async {
    let server = server(running: "trap '' TERM; echo 기다려요; sleep 30 & wait")
    await server.run()
    #expect(server.problem == "기다려요\n서버가 뜨지 않아서 껐어요.")
  }

  @Test
  func `다른 기기에 열면 같은 포트로 다시 띄우고, 앱을 다시 켜도 열어 두고, 닫으면 이 Mac에서만 들어요`() async throws {
    let name = "LocalServerTests-\(UUID())"
    let defaults = try #require(UserDefaults(suiteName: name))
    defer { defaults.removePersistentDomain(forName: name) }
    let shop = Shop(defaults: defaults)

    let first = shop.server()
    let running = Task { await first.run() }
    await shop.wait(for: ["127.0.0.1 0"])
    await settle(first)
    first.open(nearby: true)
    await shop.wait(for: ["127.0.0.1 0", ":: 4321"])
    await settle(first)
    #expect(shop.announced == ["Shop 4321"])
    #expect(first.nearbyAddresses.allSatisfy { $0.hasSuffix(":4321") })
    running.cancel()
    await running.value

    let second = shop.server()
    #expect(second.isOpenNearby)
    async let _: Void = second.run()
    await shop.wait(for: ["127.0.0.1 0", ":: 4321", ":: 4321"])
    await settle(second)
    second.open(nearby: false)
    await shop.wait(for: ["127.0.0.1 0", ":: 4321", ":: 4321", "127.0.0.1 4321"])
    #expect(!shop.server().isOpenNearby)
  }

  @Test
  func `남겨 둔 포트를 다른 프로그램이 쓰고 있으면 다른 포트로 떠요`() async throws {
    let name = "LocalServerTests-\(UUID())"
    let defaults = try #require(UserDefaults(suiteName: name))
    defer { defaults.removePersistentDomain(forName: name) }
    let shop = Shop(defaults: defaults, script: """
      [ $1 = 1234 ] && exit 1; echo '{"pdd":"http://127.0.0.1:4321"}'; read -r _
      """)
    defaults.set([shop.folder.absoluteString: 1234], forKey: "nearbyPorts")
    let server = shop.server()
    async let _: Void = server.run()
    await shop.wait(for: [":: 1234", ":: 1234", ":: 0"])
    await settle(server)
    #expect(shop.announced == ["Shop 4321"])
  }

  private func settle(_ server: LocalServer) async {
    for await isUp in Observations({ server.url != nil && !server.isRestarting }) where isUp {
      break
    }
  }
}

/// 서버를 어떻게 띄우고 무엇을 알렸는지 남겨요.
@MainActor
@Observable
private final class Shop {
  let folder: URL = .temporaryDirectory.appending(path: "Shop-\(UUID())/Shop")
  private(set) var launched: [String] = []
  private(set) var announced: [String] = []

  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private let script: String

  init(
    defaults: UserDefaults,
    script: String = #"echo '{"pdd":"http://127.0.0.1:4321"}'; read -r _"#,
  ) {
    self.defaults = defaults
    self.script = script
  }

  func server() -> LocalServer {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return LocalServer(
      folder: folder,
      command: { host, port in
        self.launched.append("\(host) \(port)")
        return ["/bin/sh", "-c", self.script, "server", "\(port)"]
      },
      defaults: defaults,
      announce: { project, port in
        self.announced.append("\(project) \(port)")
        return nil
      },
    )
  }

  func wait(for launches: [String]) async {
    for await launched in Observations({ self.launched }) where launched == launches {
      break
    }
  }
}
