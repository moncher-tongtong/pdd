import Foundation
import Testing
@testable import codemap

struct XcodeTestReportTests {
  @Test
  func `테스트 케이스를 스위트와 이름으로 읽어요`() throws {
    let json = #"""
      {"testNodes": [{"nodeType": "Test Plan", "children": [{"nodeType": "Test Suite",
       "children": [
        {"nodeType": "Test Case", "nodeIdentifier": "StoreTests/`keeps order`()",
         "result": "Passed"},
        {"nodeType": "Test Case", "nodeIdentifier": "StoreTests/`rejects input`(text:)",
         "result": "Failed", "children": [{"nodeType": "Arguments", "result": "Failed"}]},
        {"nodeType": "Test Case", "nodeIdentifier": "StoreTests/testLegacy()",
         "result": "Expected Failure"},
        {"nodeType": "Test Case", "nodeIdentifier": "StoreTests/`waits`()", "result": "Skipped"}
      ]}]}]}
      """#
    let report = try JSONDecoder().decode(XcodeTestReport.self, from: Data(json.utf8))
    #expect(report.outcomes == [
      "StoreTests/keeps order": "passed",
      "StoreTests/rejects input": "failed",
      "StoreTests/testLegacy": "passed",
      "StoreTests/waits": "skipped",
    ])
  }
}
