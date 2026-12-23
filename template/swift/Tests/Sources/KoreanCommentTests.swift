import Foundation
import Testing

struct KoreanCommentTests {
  static func comment(in line: Substring) -> Substring? {
    var isInString = false
    var index = line.startIndex
    while index < line.endIndex {
      let next = line.index(after: index)
      switch line[index] {
      case "\\" where isInString:
        index = next < line.endIndex ? line.index(after: next) : next
        continue

      case "\"":
        isInString.toggle()

      case "/" where !isInString && next < line.endIndex && line[next] == "/":
        return line[next...].drop { $0 == "/" }

      default:
        break
      }
      index = next
    }
    return nil
  }

  static func brokenRules(_ comment: String) -> [String] {
    var rules = [String]()
    if !comment.contains(#/[가-힣]/#), comment.contains(#/[A-Za-z]/#) {
      rules.append("한국어가 없어요")
    }
    if comment.contains(#/[가-힣](고|며|지만|면서|[아어여해라와워봐줘져쳐돼려내]서),\s/#) {
      rules.append("연결어미 뒤에 쉼표가 있어요")
    }
    return rules
  }

  static func problems(in content: String) -> [String] {
    var problems = [String]()
    var isInMultilineString = false
    let source = content.split(separator: "\n", omittingEmptySubsequences: false)
    for (index, line) in source.enumerated() {
      guard line.ranges(of: "\"\"\"").count.isMultiple(of: 2) else {
        isInMultilineString.toggle()
        continue
      }
      guard !isInMultilineString, let comment = comment(in: line) else { continue }
      let text = comment.trimmingCharacters(in: .whitespaces)
      let directives = ["swiftlint:", "swiftformat:", "periphery:", "swift-tools-version:"]
      guard !directives.contains(where: text.hasPrefix) else { continue }
      problems += brokenRules(text).map { "\(index + 1): \($0)" }
    }
    return problems
  }

  @Test
  func `문자열 밖의 주석만 검사해요`() {
    let source = [
      "// English only",
      "// 한국어 주석",
      "let url = \"https://example.com\" // 주소예요",
      "let path = \"a//b\" // trailing English",
      "let quote = \"\\\"//\\\"\" // 따옴표예요",
      "// periphery:ignore",
      "let text = \"\"\"",
      "  // inside a string",
      "  \"\"\"",
      "// 읽고, 써요",
      "// 순서, 이름을 봐요",
    ].joined(separator: "\n")
    #expect(Self.problems(in: source) == [
      "1: 한국어가 없어요",
      "4: 한국어가 없어요",
      "10: 연결어미 뒤에 쉼표가 있어요",
    ])
  }

  @Test
  func `주석은 한국어로 적어요`() throws {
    let files = Repository.swiftFiles()
    #expect(!files.isEmpty, "Swift 파일을 찾지 못했어요")
    for file in files {
      for problem in try Self.problems(in: String(contentsOf: file, encoding: .utf8)) {
        Issue.record("\(Repository.relativePath(of: file)):\(problem)")
      }
    }
  }
}
