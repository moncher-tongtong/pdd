import Foundation
import Testing

struct ViewModelPairTests {
  /// 폴더 하나의 파일 이름과 내용을 받아서 모델과 짝이 맞지 않는 뷰를 찾아요.
  static func problems(in folder: [String: String]) -> [String] {
    var problems = [String]()
    for (file, source) in folder.sorted(by: { $0.key < $1.key }) {
      for match in source.matches(of: #/(?m)^(?:public )?struct (\w+): View \{/#) {
        let view = match.1
        let model = "\(view)Model"
        if
          !source.contains("  private let model: \(model)\n"),
          !source.contains("  let model: \(model)\n")
        {
          problems.append("\(file): \(view) does not hold `model: \(model)`")
        }
        let declaration = "@MainActor\n@Observable\n"
        let isDeclared = ["", "public "].contains { access in
          [" {", ":"].contains { next in
            folder["\(model).swift"]?
              .contains("\(declaration)\(access)final class \(model)\(next)") == true
          }
        }
        if !isDeclared {
          problems.append("\(file): \(model).swift does not declare an observable \(model)")
        }
      }
    }
    return problems
  }

  @Test
  func `짝이 되는 모델이 없는 뷰를 찾아요`() {
    let folder = [
      "ListView.swift": "struct ListView: View {\n  let model: ListViewModel\n}",
      "ListViewModel.swift": "@MainActor\n@Observable\nfinal class ListViewModel: Counting {}",
      "RowView.swift": "public struct RowView: View {\n  let title: String\n}",
      "RowViewModel.swift": "final class RowViewModel {}",
    ]
    #expect(Self.problems(in: folder) == [
      "RowView.swift: RowView does not hold `model: RowViewModel`",
      "RowView.swift: RowViewModel.swift does not declare an observable RowViewModel",
    ])
  }

  @Test
  func `뷰마다 옆에 Observable 모델이 있어요`() throws {
    let folders = Dictionary(grouping: Repository.swiftFiles()) { $0.deletingLastPathComponent() }
    #expect(!folders.isEmpty, "Swift sources were not found")
    for (folder, files) in folders {
      var sources = [String: String]()
      for file in files {
        sources[file.lastPathComponent] = try String(contentsOf: file, encoding: .utf8)
      }
      for problem in Self.problems(in: sources) {
        Issue.record("\(Repository.relativePath(of: folder))\(problem)")
      }
    }
  }
}
