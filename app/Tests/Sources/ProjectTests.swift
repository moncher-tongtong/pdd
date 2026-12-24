import Foundation
import Testing
@testable import PDD

@MainActor
struct ProjectTests {
  private let name = "ProjectTests-\(UUID())"
  private let defaults: UserDefaults

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    // 테스트를 돌릴 때 주는 실행 인자가 여기에 남긴 최근 프로젝트까지 가려서 비워요.
    defaults.setVolatileDomain([:], forName: UserDefaults.argumentDomain)
  }

  @Test(arguments: [
    ("127.0.0.1:3000", "http://127.0.0.1:3000"),
    ("https://pdd.example.com", "https://pdd.example.com"),
    ("http://127.0.0.1:3000/", "http://127.0.0.1:3000"),
    ("https://pdd.example.com/shop//", "https://pdd.example.com/shop"),
  ])
  func `주소만 적거나 끝에 빗금을 붙여도 서버로 알아들어요`(address: String, url: String) {
    #expect(Project(address: address)?.rawValue == url)
  }

  @Test(arguments: ["", "ftp://pdd.example.com", "빈 칸"])
  func `서버의 주소가 아니면 받지 않아요`(address: String) {
    #expect(Project(address: address) == nil)
  }

  @Test
  func `같은 폴더를 다시 열면 하나로 보고 맨 앞에 둬요`() {
    defer { defaults.removePersistentDomain(forName: name) }
    let projects = Projects(defaults: defaults)
    let shop = Project(folder: URL(filePath: "/tmp/Shop"))
    projects.remember(shop)
    projects.remember(Project(folder: URL(filePath: "/tmp/Other")))
    projects.remember(Project(folder: URL(filePath: "/tmp/Shop/")))
    #expect(Projects(defaults: defaults).recent.map(\.name) == ["Shop", "Other"])
  }

  @Test
  func `처음 여는 창만 마지막에 보던 프로젝트로 돌아가고 되살린 창이 있으면 돌아가지 않아요`() {
    defer { defaults.removePersistentDomain(forName: name) }
    let shop = Project(folder: URL(filePath: "/tmp/Shop"))
    Projects(defaults: defaults).remember(shop)
    let launched = Projects(defaults: defaults)
    #expect(launched.resumed() == shop)
    #expect(launched.resumed() == nil)
    let restored = Projects(defaults: defaults)
    restored.remember(shop)
    #expect(restored.resumed() == nil)
  }

  @Test
  func `끝에 빗금을 붙여 열었던 서버와 떼고 열었던 서버는 하나로 봐요`() {
    defer { defaults.removePersistentDomain(forName: name) }
    defaults.set(
      ["http://127.0.0.1:3000", "file:///tmp/Shop/", "http://127.0.0.1:3000/"],
      forKey: "recentProjects",
    )
    #expect(Projects(defaults: defaults).recent.map(\.name) == ["127.0.0.1:3000", "Shop"])
  }
}
