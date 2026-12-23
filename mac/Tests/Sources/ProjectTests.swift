import Foundation
import Testing
@testable import PDD

@MainActor
struct ProjectTests {
  @Test(arguments: [
    ("127.0.0.1:3000", "http://127.0.0.1:3000"),
    ("https://pdd.example.com", "https://pdd.example.com"),
  ])
  func `주소만 적어도 서버로 알아들어요`(address: String, url: String) {
    #expect(Project(address: address)?.rawValue == url)
  }

  @Test(arguments: ["", "ftp://pdd.example.com", "빈 칸"])
  func `서버의 주소가 아니면 받지 않아요`(address: String) {
    #expect(Project(address: address) == nil)
  }

  @Test
  func `같은 폴더를 다시 열면 하나로 보고 맨 앞에 둬요`() throws {
    let name = "ProjectTests-\(UUID())"
    let defaults = try #require(UserDefaults(suiteName: name))
    defer { defaults.removePersistentDomain(forName: name) }
    let projects = Projects(defaults: defaults)
    let shop = Project(folder: URL(filePath: "/tmp/Shop"))
    projects.remember(shop)
    projects.remember(Project(folder: URL(filePath: "/tmp/Other")))
    projects.remember(Project(folder: URL(filePath: "/tmp/Shop/")))
    #expect(Projects(defaults: defaults).recent.map(\.name) == ["Shop", "Other"])
    #expect(projects.resumed() == shop)
    #expect(projects.resumed() == nil)
  }
}
