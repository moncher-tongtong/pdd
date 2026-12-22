import Foundation

/// 테스트를 돌린 결과예요. `outcomes`는 `스위트/이름`마다 `passed`, `failed`, `skipped` 가운데 하나예요.
struct TestResults: Encodable {
  /// 테스트를 시작한 때예요. 1970년부터 센 초예요.
  let ranAt: Double
  let outcomes: [String: String]
}

extension TestResults {
  /// xcresult 묶음에서 `xcresulttool`로 결과를 읽어요.
  init(xcresult path: String) throws {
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
