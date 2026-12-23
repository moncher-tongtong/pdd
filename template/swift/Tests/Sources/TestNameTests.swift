import Foundation
import Testing

struct TestNameTests {
  static func problems(in source: String) -> [String] {
    var problems = [String]()
    if source.contains(#/(?m)^import XCTest$/#) {
      problems.append("XCTest를 써요")
    }
    let test = #/(?m)^\s*@Test\b(?:(?!\bfunc\b)[\s\S])*?\bfunc\s+(`[^`\n]+`|\w+)/#
    for match in source.matches(of: test) where !match.1.contains(#/[가-힣]/#) {
      problems.append("테스트 이름에 한국어가 없어요: \(match.1)")
    }
    return problems
  }

  @Test
  func `한국어가 없는 테스트 이름과 XCTest를 찾아요`() {
    let source = [
      "import XCTest",
      "  @Test",
      "  func `flags stay on`() {}",
      "  @Test(arguments: [",
      "    1,",
      "  ])",
      "  func loads(_ count: Int) {}",
      "  @Test",
      "  func `플래그가 켜져 있어요`() {}",
    ].joined(separator: "\n")
    #expect(Self.problems(in: source) == [
      "XCTest를 써요",
      "테스트 이름에 한국어가 없어요: `flags stay on`",
      "테스트 이름에 한국어가 없어요: loads",
    ])
  }

  /// 앱을 직접 움직이는 테스트는 XCTest로만 쓸 수 있어서 `UITests`는 빼요.
  @Test
  func `테스트는 Swift Testing으로 쓰고 이름은 한국어예요`() throws {
    for file in Repository.swiftFiles() {
      let path = Repository.relativePath(of: file)
      guard !path.hasPrefix("UITests/") else { continue }
      for problem in try Self.problems(in: String(contentsOf: file, encoding: .utf8)) {
        Issue.record("\(path): \(problem)")
      }
    }
  }
}
