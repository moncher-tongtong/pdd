import Foundation
import Testing
@testable import codemap

struct TestResultsTests {
  @Test
  func `합친 결과의 시각은 가장 이른 때예요`() throws {
    let merged = try #require(
      TestResults(merging: [
        TestResults(ranAt: 200, outcomes: ["HelloTests/a": "passed"]),
        TestResults(ranAt: 100, outcomes: ["HelloServerTests/b": "failed"]),
      ])
    )
    #expect(merged.ranAt == 100)
    #expect(merged.outcomes == ["HelloTests/a": "passed", "HelloServerTests/b": "failed"])
  }

  @Test(arguments: [
    (["failed", "passed"], "failed"),
    (["skipped", "failed"], "failed"),
    (["skipped", "passed"], "skipped"),
    (["passed", "skipped"], "skipped"),
  ])
  func `이름이 같은 테스트는 모두 통과해야 통과예요`(outcomes: [String], outcome: String) {
    let merged = TestResults(
      merging: outcomes.map { TestResults(ranAt: 0, outcomes: ["HelloTests/a": $0]) }
    )
    #expect(merged?.outcomes == ["HelloTests/a": outcome])
  }

  @Test
  func `결과가 하나도 없으면 내놓지 않아요`() {
    #expect(TestResults(merging: []) == nil)
  }

  @Test
  func `vitest의 결과를 코드에 적힌 이름과 초로 읽어요`() throws {
    let results = try read(#"""
      {"startTime": 1798097368020, "testResults": [
        {"status": "failed", "assertionResults": [
          {"ancestorTitles": ["HelloServerTests"], "title": "인사해요", "status": "passed"},
          {"ancestorTitles": ["HelloServerTests", "처음이면"], "title": "1이에요", "status": "failed"},
          {"ancestorTitles": ["HelloServerTests"], "title": "쉬어요", "status": "skipped"},
          {"ancestorTitles": ["HelloServerTests"], "title": "나중에 해요", "status": "todo"}
        ]},
        {"status": "failed", "message": "Cannot find module", "assertionResults": []}
      ]}
      """#, tests: [])
    #expect(results.ranAt == 1_798_097_368.02)
    #expect(results.outcomes == [
      "HelloServerTests/인사해요": "passed",
      "HelloServerTests/1이에요": "failed",
      "HelloServerTests/쉬어요": "skipped",
      "HelloServerTests/나중에 해요": "skipped",
    ])
  }

  @Test(arguments: ["%s를 (꼭) 받아요", "$value를 (꼭) 받아요", "${value}를 (꼭) 받아요"])
  func `값마다 돌린 테스트는 코드에 적힌 이름으로 모아요`(name: String) throws {
    let results = try read(#"""
      {"startTime": 1000, "testResults": [{"assertionResults": [
        {"ancestorTitles": ["HelloServerTests"], "title": "a를 (꼭) 받아요", "status": "failed"},
        {"ancestorTitles": ["HelloServerTests"], "title": "b를 (꼭) 받아요", "status": "passed"}
      ]}]}
      """#, tests: ["HelloTests/a", "HelloServerTests/\(name)"])
    #expect(results.outcomes == ["HelloServerTests/\(name)": "failed"])
  }

  @Test(arguments: [
    ("%s%%를 할인해요", "10% undefined를 할인해요"),
    ("%s를 한 줄로 적어요", #"a\nb를 한 줄로 적어요"#),
  ])
  func `vitest가 바꾼 글자가 있어도 코드에 적힌 이름을 찾아요`(name: String, title: String) throws {
    let results = try read(#"""
      {"startTime": 1000, "testResults": [{"assertionResults": [
        {"ancestorTitles": ["HelloServerTests"], "title": "\#(title)", "status": "passed"}
      ]}]}
      """#, tests: ["HelloServerTests/\(name)"])
    #expect(results.outcomes == ["HelloServerTests/\(name)": "passed"])
  }

  @Test
  func `여러 이름에 맞으면 글자가 더 많이 맞는 이름으로 모아요`() throws {
    let results = try read(#"""
      {"startTime": 1000, "testResults": [{"assertionResults": [
        {"ancestorTitles": ["HelloServerTests"], "title": "a를 받아요", "status": "passed"},
        {"ancestorTitles": ["HelloServerTests"], "title": "빈 a를 받아요", "status": "failed"}
      ]}]}
      """#, tests: ["HelloServerTests/%s를 받아요", "HelloServerTests/빈 %s를 받아요"])
    #expect(results.outcomes == [
      "HelloServerTests/%s를 받아요": "passed",
      "HelloServerTests/빈 %s를 받아요": "failed",
    ])
  }

  @Test
  func `보고서가 아니면 무엇을 할지 알려요`() {
    #expect {
      try read("{}", tests: [])
    } throws: { error in
      error.localizedDescription.contains("서버 테스트를 다시 돌려요")
    }
  }

  private func read(_ json: String, tests: [String]) throws -> TestResults {
    let file = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).json")
    try Data(json.utf8).write(to: file)
    defer { try? FileManager.default.removeItem(at: file) }
    return try TestResults(path: file.path, tests: tests)
  }
}
