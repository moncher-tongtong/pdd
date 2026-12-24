import Foundation

/// vitest의 `json` 리포터가 내놓는 JSON이에요. import가 깨져서 못 돈 파일은 `assertionResults`가 비어 있어요.
struct VitestReport: Decodable {
  /// 1970년부터 센 밀리초예요.
  let startTime: Double
  let testResults: [File]

  struct File: Decodable {
    let assertionResults: [Test]
  }

  struct Test: Decodable {
    let ancestorTitles: [String]
    let title: String
    let status: String
  }

  /// 테스트마다 결과를 뽑아요. 값을 채운 이름은 `tests`에서 찾은, 코드에 적힌 이름으로 되돌려요.
  func outcomes(of tests: [String]) -> [String: String] {
    var outcomes = [String: String]()
    for test in testResults.flatMap(\.assertionResults) {
      guard let suite = test.ancestorTitles.first else { continue }
      let filled = "\(suite)/\(test.title)"
      let closest = tests
        .filter { $0.hasPrefix("\(suite)/") && Self.fills($0, filled) }
        .max { Self.fixed($0).joined().count < Self.fixed($1).joined().count }
      let name = tests.contains(filled) ? filled : closest ?? filled
      let outcome = ["passed", "failed"].contains(test.status) ? test.status : "skipped"
      outcomes.merge([name: outcome], uniquingKeysWith: TestResults.worse)
    }
    return outcomes
  }

  /// `it.each`의 `%s`와 `$값`, 백틱의 `${값}` 자리에 무엇을 채워도 `filled`가 되는지 봐요.
  private static func fills(_ name: String, _ filled: String) -> Bool {
    let pattern = fixed(name).map(NSRegularExpression.escapedPattern).joined(separator: ".*")
    return filled.range(of: "(?s)^\(pattern)$", options: .regularExpression) != nil
  }

  /// 값을 채우는 자리 사이에 있는, 바뀌지 않는 글자예요.
  private static func fixed(_ name: String) -> [String] {
    name
      .split(separator: /%[a-zA-Z#$%]|\$\{[^}]*\}|\$[\w.#]+/, omittingEmptySubsequences: false)
      .map(String.init)
  }
}
