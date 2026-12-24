import Foundation
import Testing

struct RepeatedCodeTests {
  /// 이만큼 이어서 같으면 한 곳에 둘 코드로 봐요.
  private static let limit = 4

  /// 기능의 파일 경로와 내용을 받아서 다른 기능에도 똑같이 있는 코드를 찾아요.
  static func problems(in files: [String: String]) -> [String] {
    var seen = [[Substring]: (file: String, line: Int)]()
    var problems = [String]()
    for (file, source) in files.sorted(by: { $0.key < $1.key }) {
      let lines = source.split(separator: "\n", omittingEmptySubsequences: false).enumerated()
        .map { (number: $0 + 1, text: $1.trimmingPrefix(while: \.isWhitespace)) }
        .filter { isCompared($0.text) }
      var reported = Set<String>()
      for start in lines.indices.dropLast(limit - 1) {
        let run = lines[start..<start + limit]
        guard run.contains(where: { usesValue($0.text) }) else { continue }
        let (other, line) = seen[run.map(\.text), default: (file, 0)]
        if feature(of: other) == feature(of: file) {
          seen[run.map(\.text)] = (file, run[start].number)
        } else if reported.insert(other).inserted {
          problems.append("\(other):\(line)과 \(file):\(run[start].number)부터 같은 코드가 이어져요.")
        }
      }
    }
    return problems
  }

  private static func feature(of file: String) -> Substring {
    file.split(separator: "/")[1]
  }

  /// 괄호뿐인 줄, 주석, import, 받은 것을 들고 있기만 하는 줄, 묶음을 여는 줄은 달라질 수 없어서 견주지 않아요. 모델에 시키는 줄은
  /// 기능마다 따로 둬요.
  private static func isCompared(_ line: Substring) -> Bool {
    line.contains(#/\w/#) && !line.contains(
      #/^(?:/{2}|(?:public )?import |@ObservationIgnored |self\.(\w+) = \1$|(?:\w+ )?\w+: .*,$|.*\{$|.*\bmodel\.|Spacer\(\))/#
    )
  }

  /// `book.title`처럼 값을 쓰는 줄이에요. 이런 줄이 하나도 없으면 단추와 여백의 모양이 우연히 같은 것이에요.
  private static func usesValue(_ line: Substring) -> Bool {
    line.contains(#/(?:^|[^\w."])[a-z]\w*\.[a-z]/#)
  }

  @Test
  func `다른 기능에도 있는 코드만 찾아요`() {
    let row = """
      HStack {
        Text(book.title)
          .font(.headline)
        Text(book.author)
          .foregroundStyle(.secondary)
        Spacer()
      }
      .padding()
      """
    let buttons = """
      Button("취소", role: .cancel) { dismiss() }
        .keyboardShortcut(.cancelAction)
      Button("담기") { Task { await model.keep() } }
        .keyboardShortcut(.defaultAction)
        .buttonStyle(.borderedProminent)
      """
    let files = [
      "Features/Shelf/Sources/Shelf.swift": "import SwiftUI\n\n\(row)",
      "Features/Shelf/Sources/ShelfDetail.swift": row,
      "Features/Loan/Sources/Loan.swift": "// 빌린 책이에요.\n\(row)",
      "Features/Note/Sources/Note.swift": row.replacing("headline", with: "title"),
      "Features/Shelf/Sources/ShelfForm.swift": buttons,
      "Features/Loan/Sources/LoanForm.swift": buttons,
    ]
    #expect(Self.problems(in: files) == [
      "Features/Loan/Sources/Loan.swift:3과 Features/Shelf/Sources/Shelf.swift:4부터 같은 코드가 이어져요.",
      "Features/Loan/Sources/Loan.swift:3과 Features/Shelf/Sources/ShelfDetail.swift:2부터 같은 코드가 이어져요.",
    ])
  }

  @Test
  func `두 기능에 같은 코드가 없어요`() throws {
    var files = [String: String]()
    for file in Repository.swiftFiles() {
      let path = Repository.relativePath(of: file)
      let folders = path.split(separator: "/")
      if folders[0] == "Features", ["Sources", "Interface"].contains(folders[2]) {
        files[path] = try String(contentsOf: file, encoding: .utf8)
      }
    }
    #expect(!files.isEmpty, "Swift sources were not found")
    for problem in Self.problems(in: files) {
      Issue.record("\(problem) 한 기능의 `Interface`에 하나만 두고 함께 써요.")
    }
  }
}
