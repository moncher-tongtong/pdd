import Foundation
import Testing
@testable import codemap

struct OptionsTests {
  @Test
  func `옵션마다 뒤따르는 값을 모아요`() throws {
    let options = try Options([
      "--sources",
      "App",
      "Core",
      "--tests",
      "Tests",
      "--results",
      "Logs",
      "server-test.json",
      "--definition",
      "product/map.json",
      "--send",
      "http://127.0.0.1:3000",
      "--watch",
    ])
    #expect(options.sources == ["App", "Core"])
    #expect(options.tests == ["Tests"])
    #expect(options.results == ["Logs", "server-test.json"])
    #expect(options.definition == "product/map.json")
    #expect(options.server == URL(string: "http://127.0.0.1:3000"))
    #expect(options.watches)
  }

  @Test
  func `보낼 곳 없이는 지켜보지 않아요`() {
    #expect(throws: Failure.self) { try Options(["--sources", "App", "--watch"]) }
  }

  @Test
  func `보낼 곳 없이는 제품 정의를 받지 않아요`() {
    #expect(throws: Failure.self) { try Options(["--definition", "product/map.json"]) }
  }

  @Test
  func `보낼 곳의 주소가 빠지면 알려요`() {
    #expect(throws: Failure.self) { try Options(["--sources", "App", "--send"]) }
  }
}
