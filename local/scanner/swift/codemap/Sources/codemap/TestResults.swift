import Foundation

/// 테스트를 돌린 결과예요. `outcomes`는 `스위트/이름`마다 `passed`, `failed`, `skipped` 가운데 하나예요.
struct TestResults: Encodable {
  /// 테스트를 시작한 때예요. 1970년부터 센 초예요. 여러 결과를 합쳤으면 그 가운데 가장 이른 때예요.
  let ranAt: Double
  let outcomes: [String: String]
}

extension TestResults {
  /// 하나도 없으면 `nil`이에요.
  init?(merging results: [TestResults]) {
    guard let ranAt = results.map(\.ranAt).min() else { return nil }
    self.ranAt = ranAt
    outcomes = results.reduce(into: [:]) {
      $0.merge($1.outcomes, uniquingKeysWith: Self.worse)
    }
  }

  /// 이름이 같은 테스트가 여럿이면 모두 통과해야 통과이고, 하나만 실패해도 실패예요.
  static func worse(_ first: String, _ second: String) -> String {
    first == "passed" || second == "failed" ? second : first
  }

  /// `path`는 xcresult 묶음이거나 vitest의 JSON 보고서예요. `tests`는 코드에서 찾은 테스트예요.
  init(path: String, tests: [String]) throws {
    guard path.hasSuffix(".json") else {
      try self.init(xcresult: path)
      return
    }
    guard
      let report = try? JSONDecoder().decode(
        VitestReport.self,
        from: Data(contentsOf: URL(filePath: path)),
      )
    else {
      throw Failure(errorDescription: "\(path)이 vitest의 JSON 보고서가 아니에요. 서버 테스트를 다시 돌려요")
    }
    self.init(ranAt: report.startTime / 1000, outcomes: report.outcomes(of: tests))
  }

  /// xcresult 묶음에서 `xcresulttool`로 결과를 읽어요.
  private init(xcresult path: String) throws {
    let report = try JSONDecoder().decode(
      XcodeTestReport.self,
      from: Self.testResults("tests", path),
    )
    let summary = try JSONDecoder().decode(
      XcodeTestSummary.self,
      from: Self.testResults("summary", path),
    )
    self.init(ranAt: summary.startTime, outcomes: report.outcomes)
  }

  private static func testResults(_ report: String, _ path: String) throws -> Data {
    let process = Process()
    let output = Pipe()
    process.executableURL = URL(filePath: "/usr/bin/xcrun")
    process.arguments = ["xcresulttool", "get", "test-results", report, "--path", path]
    process.standardOutput = output
    try process.run()
    let data = output.fileHandleForReading.readDataToEndOfFile()
    process.waitUntilExit()
    return data
  }
}
