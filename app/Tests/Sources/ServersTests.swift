import Foundation
import Testing
@testable import PDD

@MainActor
struct ServersTests {
  private let name = "ServersTests-\(UUID())"
  private let defaults: UserDefaults
  private let remote: ServerID

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    // 테스트를 돌릴 때 주는 실행 인자가 여기에 남긴 서버까지 가려서 비워요.
    defaults.setVolatileDomain([:], forName: UserDefaults.argumentDomain)
    remote = try #require(ServerID(address: "pdd.example.com"))
  }

  @Test(arguments: [
    ("127.0.0.1:3000", "http://127.0.0.1:3000"),
    ("https://pdd.example.com", "https://pdd.example.com"),
    ("http://127.0.0.1:3000/", "http://127.0.0.1:3000"),
    ("https://pdd.example.com/shop//", "https://pdd.example.com/shop"),
  ])
  func `주소만 적거나 끝에 빗금을 붙여도 서버로 알아들어요`(address: String, url: String) throws {
    #expect(try ServerID(address: address) == .remote(#require(URL(string: url))))
  }

  @Test(arguments: ["", "ftp://pdd.example.com", "빈 칸", "file:///tmp/Shop"])
  func `서버의 주소가 아니면 받지 않아요`(address: String) {
    #expect(ServerID(address: address) == nil)
  }

  @Test(arguments: [
    ("http://mac.local:3000/projects/a1/", "http://mac.local:3000", "a1"),
    ("https://pdd.example.com/team/projects/a1", "https://pdd.example.com/team", "a1"),
    ("mac.local:3000/projects", "http://mac.local:3000/projects", nil),
    ("mac.local:3000", "http://mac.local:3000", nil),
  ] as [(String, String, String?)])
  func `터미널이 알려 준 주소를 그대로 적으면 그 서버의 그 프로젝트를 열어요`(
    address: String,
    url: String,
    project: String?,
  ) throws {
    let server = try ServerID.remote(#require(URL(string: url)))
    #expect(WindowPlace(address: address) == WindowPlace(server: server, project: project))
  }

  @Test
  func `서버마다 마지막에 보던 자리만 남기고, 마지막에 쓴 서버를 맨 앞에 둬요`() {
    defer { defaults.removePersistentDomain(forName: name) }
    let servers = Servers(defaults: defaults)
    servers.remember(WindowPlace(server: .thisMac, project: "shop"))
    servers.remember(WindowPlace(server: remote))
    servers.remember(WindowPlace(server: .thisMac, project: "other"))
    #expect(Servers(defaults: defaults).recent == [
      WindowPlace(server: .thisMac, project: "other"),
      WindowPlace(server: remote),
    ])
    servers.forget(remote)
    #expect(Servers(defaults: defaults).recent.map(\.server) == [.thisMac])
  }

  @Test
  func `처음 여는 창만 마지막에 보던 자리로 돌아가고 되살린 창이 있으면 돌아가지 않아요`() {
    defer { defaults.removePersistentDomain(forName: name) }
    let shop = WindowPlace(server: .thisMac, project: "shop")
    Servers(defaults: defaults).remember(shop)
    let launched = Servers(defaults: defaults)
    #expect(launched.resumed() == shop)
    #expect(launched.resumed() == nil)
    let restored = Servers(defaults: defaults)
    restored.remember(shop)
    #expect(restored.resumed() == nil)
  }

  @Test
  func `같은 서버를 여는 창은 로그인과 줄기를 함께 써요`() throws {
    let servers = Servers(defaults: defaults)
    let here = try #require(URL(string: "http://127.0.0.1:3000"))
    let there = try #require(URL(string: "https://pdd.example.com"))
    #expect(servers.session(at: here) === servers.session(at: here))
    #expect(servers.session(at: here) !== servers.session(at: there))
  }
}
