/// `xcresulttool get test-results tests`가 내놓는 JSON이에요.
struct XcodeTestReport: Decodable {
  let testNodes: [Node]

  struct Node: Decodable {
    let nodeType: String
    let nodeIdentifier: String?
    let result: String?
    let children: [Node]?
  }

  /// 테스트 케이스마다 `스위트/이름`과 결과를 뽑아요. 이름에서 백틱과 인자 목록은 떼요.
  var outcomes: [String: String] {
    var outcomes = [String: String]()
    var queue = testNodes
    while let node = queue.popLast() {
      guard node.nodeType == "Test Case", let identifier = node.nodeIdentifier else {
        queue += node.children ?? []
        continue
      }
      let parts = identifier.split(separator: "/", maxSplits: 1)
      guard
        parts.count == 2,
        let name = parts[1].wholeMatch(of: /`?([^`]+?)`?\([^()]*\)/)?.output.1
      else { continue }
      outcomes["\(parts[0])/\(name)"] =
        switch node.result {
        case "Passed",
             "Expected Failure": "passed"
        case "Skipped": "skipped"
        default: "failed"
        }
    }
    return outcomes
  }
}
