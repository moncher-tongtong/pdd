import Foundation
import Observation
import PDDServerApi
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct LocalServerTests {
  private static let up = #"echo '{"pdd":"http://127.0.0.1:4321","key":"열쇠"}'; read -r _"#
  private static let visit: Session.Visit = .init(
    state: .init(value1: .signedIn),
    server: "민지의 Mac",
  )

  private let name = "LocalServerTests-\(UUID())"
  private let defaults: UserDefaults
  private let fake: FakeServer = .init()

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    defaults.setVolatileDomain([:], forName: UserDefaults.argumentDomain)
  }

  private func server(running script: String) -> LocalServer {
    LocalServer(
      command: { ["/bin/sh", "-c", script, "server", "\($1)"] },
      patience: .milliseconds(500),
      defaults: defaults,
      transport: fake,
    )
  }

  private func waitForProblem(of server: LocalServer) async {
    for await problem in Observations({ server.problem }) where problem != nil {
      break
    }
  }

  private func wait(until isReady: @escaping @MainActor @Sendable () -> Bool) async {
    for await isReady in Observations(isReady) where isReady {
      break
    }
  }

  @Test
  func `셸 설정이 앞에 다른 말을 찍어도 서버가 알린 주소를 찾고, 다시 띄울 때 같은 포트를 써요`() async {
    let server = server(running: """
      echo 안녕하세요; [ $1 = 0 ] && port=4321 || port=$(($1 + 1))
      echo "{\\"pdd\\":\\"http://127.0.0.1:$port\\",\\"key\\":\\"열쇠\\"}"; [ $1 = 0 ] && exit 1; read -r _
      """)
    server.start()
    for await port in Observations({ server.server?.url.port }) where port == 4322 {
      break
    }
  }

  @Test
  func `이어서 세 번 꺼지면 그만 띄우고 서버가 남긴 말을 보여 줘요`() async {
    let server = server(running: "echo node를 찾지 못했어요 >&2; exit 1")
    server.start()
    await waitForProblem(of: server)
    #expect(server.problem == "node를 찾지 못했어요")
    #expect(server.server == nil)
  }

  @Test
  func `셸 설정이 남긴 말은 서버가 꺼진 까닭에 섞지 않아요`() async {
    let server = server(running: """
      echo 설정을 읽지 못했어요 >&2; echo \(LocalServer.handover); echo node를 찾지 못했어요 >&2; exit 1
      """)
    server.start()
    await waitForProblem(of: server)
    #expect(server.problem == "node를 찾지 못했어요")
  }

  @Test
  func `셸이 멈춰서 서버가 뜨지 않으면 끄고 알려요`() async {
    let server = server(running: "trap '' TERM; echo 기다려요; sleep 30 & wait")
    server.start()
    await waitForProblem(of: server)
    #expect(server.problem == "기다려요\n서버가 뜨지 않아서 껐어요.")
  }

  @Test
  func `폴더를 열면 서버를 띄워서 보던 워크스페이스에 열쇠와 함께 맡기고, 그 프로젝트의 자리를 돌려줘요`() async throws {
    defer { defaults.removePersistentDomain(forName: name) }
    let shop = Components.Schemas.ProjectDto.fixture()
    try fake.answer("postProject", status: 201, with: shop)
    let local = server(running: Self.up)
    let folder = URL(filePath: "/tmp/가게/Shop", directoryHint: .isDirectory)
    let place = try await Servers(defaults: defaults).add(folder, to: local, in: "lab")
    #expect(place == WindowPlace(server: .thisMac, project: "shop"))
    #expect(fake.authorization(of: "postProject") == "Bearer 열쇠")
    let forms = try fake.received("postProject", as: Components.Schemas.FolderFormDto.self)
    #expect(forms == [.init(folder: "/tmp/가게/Shop/", workspace: "lab")])
  }

  @Test
  func `서버가 폴더를 받지 않거나 뜨지 못하면 그 까닭을 보여 줘요`() async throws {
    defer { defaults.removePersistentDomain(forName: name) }
    let servers = Servers(defaults: defaults)
    let folder = URL(filePath: "/tmp/Shop")
    let errand = Errand<URL>()
    let reason = "PDD로 만드는 앱의 폴더가 아니에요. product/map.json이 없어요: /tmp/Shop"
    try fake.refuse("postProject", because: reason)
    let up = server(running: Self.up)
    await errand.run(folder) { _ = try await servers.add(folder, to: up, in: nil) }
    #expect(errand.refusal == reason)
    let down = server(running: "echo node를 찾지 못했어요 >&2; exit 1")
    await errand.run(folder) { _ = try await servers.add(folder, to: down, in: nil) }
    #expect(errand.refusal == "node를 찾지 못했어요")
  }

  @Test
  func `붙어 있던 서버가 같은 포트로 다시 뜨면, 새 열쇠를 받을 때까지 기다렸다가 폴더를 맡겨요`() async throws {
    try fake.answer("getSession", with: Self.visit)
    try fake.answer("getWorkCount", with: Components.Schemas.WorkCountDto(count: 0))
    let shop = Components.Schemas.ProjectDto.fixture()
    try fake.answer("postProject", status: 201, with: shop)
    // 터미널에서 띄운 서버가 있으면 주소만 알리고 바로 끝나요.
    let server = server(running: """
      [ $1 = 0 ] && key=앞 || key=새; echo "{\\"pdd\\":\\"http://127.0.0.1:4321\\",\\"key\\":\\"$key\\"}"
      """)
    server.start()
    await wait { server.isUp && !server.isOwned }
    try fake.refuse("getWorkCount", status: 401, because: "서버를 띄운 사람만 할 수 있어요.")
    await wait { !server.isUp }
    try fake.answer("getWorkCount", with: Components.Schemas.WorkCountDto(count: 0))
    #expect(try await server.add(URL(filePath: "/tmp/Shop"), in: nil) == "shop")
    #expect(fake.authorization(of: "postProject") == "Bearer 새")
  }

  @Test
  func `앱을 끄면 멈출 일의 수를 열쇠로 묻고, 띄우지 않았으면 묻지 않아요`() async throws {
    try fake.answer("getWorkCount", with: Components.Schemas.WorkCountDto(count: 2))
    let server = server(running: Self.up)
    #expect(await server.workCount == 0)
    #expect(fake.receivedCount(of: "getWorkCount") == 0)
    server.start()
    await wait { server.isUp }
    #expect(await server.workCount == 2)
    #expect(fake.authorization(of: "getWorkCount") == "Bearer 열쇠")
  }

  @Test
  func `다른 기기에 열면 같은 포트로 다시 띄우고, 앱을 다시 켜도 열어 두고, 닫으면 이 Mac에서만 들어요`() async throws {
    defer { defaults.removePersistentDomain(forName: name) }
    try fake.answer("getSession", with: Self.visit)
    let launches = Launches(defaults: defaults, script: Self.up, transport: fake)

    let first = launches.server()
    first.start()
    await launches.wait(for: ["127.0.0.1 0"])
    await wait { first.isUp }
    first.open(nearby: true)
    await launches.wait(for: ["127.0.0.1 0", ":: 4321"])
    await wait { launches.announced == ["민지의 Mac 4321"] }
    #expect(first.nearbyAddresses.allSatisfy { $0.hasSuffix(":4321") })

    let second = launches.server()
    #expect(second.isOpenNearby)
    second.start()
    await launches.wait(for: ["127.0.0.1 0", ":: 4321", ":: 4321"])
    await wait { second.isUp }
    second.open(nearby: false)
    await launches.wait(for: ["127.0.0.1 0", ":: 4321", ":: 4321", "127.0.0.1 4321"])
    #expect(!launches.server().isOpenNearby)
  }

  @Test
  func `남겨 둔 포트를 다른 프로그램이 쓰고 있으면 다른 포트로 떠요`() async throws {
    defer { defaults.removePersistentDomain(forName: name) }
    try fake.answer("getSession", with: Self.visit)
    let launches = Launches(
      defaults: defaults,
      script: "[ $1 = 1234 ] && exit 1; \(Self.up)",
      transport: fake,
    )
    defaults.set(1234, forKey: "nearbyPort")
    let server = launches.server()
    server.start()
    await launches.wait(for: [":: 1234", ":: 1234", ":: 0"])
    await wait { launches.announced == ["민지의 Mac 4321"] }
  }
}

/// 서버를 어떻게 띄우고 어떤 이름과 포트를 알렸는지 남겨요.
@MainActor
@Observable
private final class Launches {
  private(set) var launched: [String] = []
  private(set) var announced: [String] = []

  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private let script: String
  @ObservationIgnored private let transport: FakeServer

  init(defaults: UserDefaults, script: String, transport: FakeServer) {
    self.defaults = defaults
    self.script = script
    self.transport = transport
  }

  func server() -> LocalServer {
    LocalServer(
      command: { host, port in
        self.launched.append("\(host) \(port)")
        return ["/bin/sh", "-c", self.script, "server", "\(port)"]
      },
      defaults: defaults,
      announce: { mac, port in
        self.announced.append("\(mac) \(port)")
        return nil
      },
      transport: transport,
    )
  }

  func wait(for launches: [String]) async {
    for await launched in Observations({ self.launched }) where launched == launches {
      break
    }
  }
}
