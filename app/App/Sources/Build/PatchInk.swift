import SwiftUI

/// 바뀐 줄을 그리는 법이에요. 왼쪽에 줄 번호와 더하고 뺀 표시를 그리고, 바뀐 줄의 바탕을 옅게 칠해요.
struct PatchInk {
  static let margin = 10.0

  let patch: Patch
  /// 글자를 키운 만큼이에요.
  let scale: Double
  private let codeFont: NativeFont
  private let numberFont: NativeFont
  private let digitWidth: Double
  /// 줄 번호 한 칸의 폭이에요. 번호가 없는 글이면 0이에요.
  private let numberWidth: Double

  init(_ patch: Patch, scale: Double) {
    self.patch = patch
    self.scale = scale
    codeFont = .monospacedSystemFont(ofSize: 12 * scale, weight: .regular)
    numberFont = .monospacedDigitSystemFont(ofSize: 11 * scale, weight: .regular)
    digitWidth = ("0" as NSString).size(withAttributes: [.font: numberFont]).width
    let last = patch.lines.reduce(0) { max($0, $1.before ?? 0, $1.after ?? 0) }
    numberWidth = last == 0 ? 0 : Double(String(last).count) * digitWidth + Self.margin
  }

  private var markWidth: Double {
    16 * scale
  }

  /// 줄 번호와 표시를 그리고 글이 시작하는 자리예요.
  var textStart: Double {
    Self.margin + numberWidth * 2 + markWidth
  }

  var text: NSAttributedString {
    let paragraph = NSMutableParagraphStyle()
    paragraph.minimumLineHeight = 18 * scale
    paragraph.maximumLineHeight = 18 * scale
    let code = NSMutableAttributedString(string: patch.text, attributes: [
      .font: codeFont,
      .foregroundColor: NativeColor.labelColor,
      .paragraphStyle: paragraph,
      .baselineOffset: 1.5 * scale,
    ])
    for (line, next) in zip(patch.lines, patch.lines.dropFirst().map(\.start) + [code.length])
      where line.mark == .aside {
      code.addAttribute(
        .foregroundColor,
        value: NativeColor(Theme.secondary),
        range: NSRange(location: line.start, length: next - line.start),
      )
    }
    return code
  }

  /// 글을 이 폭에 접어 놓았을 때의 높이예요.
  func height(fitting width: Double, in container: NSTextContainer) -> Double {
    textSize(within: width - textStart - Self.margin, in: container).height
  }

  /// 긴 줄을 접지 않고 놓았을 때의 크기예요.
  func unfoldedSize(in container: NSTextContainer) -> CGSize {
    let text = textSize(within: 100_000, in: container)
    return CGSize(width: textStart + text.width + Self.margin, height: text.height)
  }

  private func textSize(within width: Double, in container: NSTextContainer) -> CGSize {
    guard let layoutManager = container.layoutManager else { return .zero }
    let size = CGSize(width: width, height: .infinity)
    if container.size != size {
      container.size = size
    }
    layoutManager.ensureLayout(for: container)
    let used = layoutManager.usedRect(for: container)
    // 마지막 줄바꿈 뒤에 생기는 빈 줄은 세지 않아요.
    return CGSize(
      width: used.width,
      height: used.height - layoutManager.extraLineFragmentRect.height,
    )
  }

  /// 글자 뒤에 줄 번호와 표시, 바탕을 그려요.
  func paint(_ glyphs: NSRange, of layoutManager: NSLayoutManager, width: Double) {
    guard !patch.lines.isEmpty else { return }
    let first = layoutManager.characterIndexForGlyph(at: glyphs.location)
    var index = patch.lines.lastIndex { $0.start <= first } ?? 0
    layoutManager.enumerateLineFragments(forGlyphRange: glyphs) { fragment, _, _, glyphs, _ in
      let start = layoutManager.characterIndexForGlyph(at: glyphs.location)
      while index + 1 < patch.lines.count, patch.lines[index + 1].start <= start {
        index += 1
      }
      let line = patch.lines[index]
      let row = CGRect(x: 0, y: fragment.minY, width: width, height: fragment.height)
      paint(line, in: row, isFirst: line.start == start)
    }
  }

  /// `isFirst`가 거짓이면 접혀서 이어지는 줄이라 바탕만 칠해요.
  private func paint(_ line: Patch.Line, in row: CGRect, isFirst: Bool) {
    let color = line.mark.color
    if let tint = color?.withAlphaComponent(0.13) ?? (line.mark == .aside ? NativeColor(Theme.hovered) : nil) {
      tint.setFill()
      NativePath(rect: row).fill()
    }
    guard isFirst else { return }
    for (column, number) in [line.before, line.after].enumerated() {
      if let number {
        let digits = String(number)
        let width = Double(digits.count) * digitWidth
        (digits as NSString).draw(
          at: CGPoint(x: Double(column + 1) * numberWidth - width, y: row.minY + 2 * scale),
          withAttributes: [
            .font: numberFont,
            .foregroundColor: NativeColor(Theme.secondary),
          ],
        )
      }
    }
    if let color, let sign = line.mark.sign {
      (sign as NSString).draw(
        at: CGPoint(x: numberWidth * 2 + Self.margin, y: row.minY + scale),
        withAttributes: [.font: codeFont, .foregroundColor: color],
      )
    }
  }
}

extension Patch.Mark {
  fileprivate var color: NativeColor? {
    switch self {
    case .added: NativeColor(Theme.passed)
    case .removed: NativeColor(Theme.returned)
    case .same,
         .aside: nil
    }
  }

  fileprivate var sign: String? {
    switch self {
    case .added: "+"
    case .removed: "−"
    case .same,
         .aside: nil
    }
  }
}
