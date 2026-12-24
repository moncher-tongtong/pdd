/// 파일에서 바뀐 줄이에요. 더하고 뺀 표시와 줄 번호는 글에 섞지 않아서, 골라서 복사하면 코드만 남아요.
struct Patch: Equatable {
  enum Mark {
    case same
    case added
    case removed
    /// 파일의 줄이 아니라 자리를 알리는 말이에요.
    case aside
  }

  struct Line: Equatable {
    let mark: Mark
    /// `text`의 어디서 시작하는지예요. UTF-16으로 세요.
    let start: Int
    /// 바뀌기 전 파일에서 몇 번째 줄인지예요.
    let before: Int?
    /// 바뀐 뒤 파일에서 몇 번째 줄인지예요.
    let after: Int?
  }

  /// 줄마다 줄바꿈으로 끝나요.
  private(set) var text = ""
  private(set) var lines: [Line] = []
  private var end = 0

  /// `unified`는 `git diff`가 내놓는 모양이에요.
  init(unified: String) {
    var before = 0
    var after = 0
    for line in Self.split(unified) {
      let code = line.dropFirst()
      switch line.first {
      case UInt8(ascii: "+"):
        append(code, .added, after: after)
        after += 1

      case UInt8(ascii: "-"):
        append(code, .removed, before: before)
        before += 1

      case UInt8(ascii: "@"):
        if let place = Substring(line).firstMatch(of: /@@ -(\d+)\S* \+(\d+)/) {
          before = Int(place.1) ?? 0
          after = Int(place.2) ?? 0
        }
        append(line, .aside)

      // 파일이 줄바꿈 없이 끝난다고 알리는 줄이에요.
      case UInt8(ascii: "\\"):
        append(line, .aside)

      default:
        append(code, .same, before: before, after: after)
        before += 1
        after += 1
      }
    }
  }

  /// `edit`는 에이전트가 고치면서 적은 것이에요. 줄마다 `+ `나 `- `로 시작하거나, 새로 적은 파일을 통째로 담고 있어요.
  init(edit: String) {
    let lines = Self.split(edit)
    let marks = lines.map { line -> Mark? in
      line.starts(with: "+ ".utf8) ? .added : line.starts(with: "- ".utf8) ? .removed : nil
    }
    let isMarked = marks.allSatisfy { $0 != nil }
    for (line, mark) in zip(lines, marks) {
      append(isMarked ? line.dropFirst(2) : line, isMarked ? mark ?? .same : .same)
    }
  }

  /// `\r\n`은 한 글자라서 글자로 나누면 줄이 이어져요.
  private static func split(_ text: String) -> [Substring.UTF8View] {
    text.utf8.split(separator: UInt8(ascii: "\n"), omittingEmptySubsequences: false).map { line in
      line.last == UInt8(ascii: "\r") ? line.dropLast() : line
    }
  }

  private mutating func append(
    _ code: Substring.UTF8View,
    _ mark: Mark,
    before: Int? = nil,
    after: Int? = nil,
  ) {
    let code = Substring(code)
    lines.append(Line(mark: mark, start: end, before: before, after: after))
    text += code
    text += "\n"
    end += code.utf16.count + 1
  }
}
