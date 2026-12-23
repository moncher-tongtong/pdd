import AppKit
import SwiftUI

/// 왼쪽에 줄 번호와 더하고 뺀 표시를 그리고, 바뀐 줄의 바탕을 옅게 칠해요.
final class PatchTextView: NSTextView {
  private static let codeFont = NSFont.monospacedSystemFont(ofSize: 12, weight: .regular)
  private static let numberFont = NSFont.monospacedDigitSystemFont(ofSize: 11, weight: .regular)
  private static let digitWidth = ("0" as NSString).size(withAttributes: [.font: numberFont]).width
  private static let margin = 10.0
  private static let markWidth = 16.0

  private var patch: Patch?
  /// 줄 번호 한 칸의 폭이에요. 번호가 없는 글이면 0이에요.
  private var numberWidth = 0.0

  override var textContainerOrigin: NSPoint {
    NSPoint(x: Self.margin + numberWidth * 2 + Self.markWidth, y: 0)
  }

  func show(_ patch: Patch) {
    guard patch != self.patch, let textStorage else { return }
    self.patch = patch
    isEditable = false
    drawsBackground = false
    textContainer?.lineFragmentPadding = 0
    textContainer?.widthTracksTextView = false

    let last = patch.lines.reduce(0) { max($0, $1.before ?? 0, $1.after ?? 0) }
    numberWidth = last == 0 ? 0 : Double(String(last).count) * Self.digitWidth + Self.margin

    let paragraph = NSMutableParagraphStyle()
    paragraph.minimumLineHeight = 18
    paragraph.maximumLineHeight = 18
    let code = NSMutableAttributedString(string: patch.text, attributes: [
      .font: Self.codeFont,
      .foregroundColor: NSColor.labelColor,
      .paragraphStyle: paragraph,
      .baselineOffset: 1.5,
    ])
    for (line, next) in zip(patch.lines, patch.lines.dropFirst().map(\.start) + [code.length])
      where line.mark == .aside {
      code.addAttribute(
        .foregroundColor,
        value: NSColor.tertiaryLabelColor,
        range: NSRange(location: line.start, length: next - line.start),
      )
    }
    textStorage.setAttributedString(code)
  }

  func height(fitting width: Double) -> Double {
    guard let layoutManager, let textContainer else { return 0 }
    let size = NSSize(width: width - textContainerOrigin.x - Self.margin, height: .infinity)
    if textContainer.size != size {
      textContainer.size = size
    }
    layoutManager.ensureLayout(for: textContainer)
    // 마지막 줄바꿈 뒤에 생기는 빈 줄은 세지 않아요.
    return layoutManager.usedRect(for: textContainer).height
      - layoutManager.extraLineFragmentRect.height
  }

  override func drawBackground(in rect: NSRect) {
    super.drawBackground(in: rect)
    guard let patch, let layoutManager, let textContainer else { return }
    let shown = NSRect(x: 0, y: rect.minY, width: textContainer.size.width, height: rect.height)
    let glyphs = layoutManager.glyphRange(forBoundingRect: shown, in: textContainer)
    let first = layoutManager.characterIndexForGlyph(at: glyphs.location)
    var index = patch.lines.lastIndex { $0.start <= first } ?? 0
    layoutManager.enumerateLineFragments(forGlyphRange: glyphs) { fragment, _, _, glyphs, _ in
      let start = layoutManager.characterIndexForGlyph(at: glyphs.location)
      while index + 1 < patch.lines.count, patch.lines[index + 1].start <= start {
        index += 1
      }
      let line = patch.lines[index]
      self.paint(line, in: fragment, isFirst: line.start == start)
    }
  }

  /// `isFirst`가 거짓이면 접혀서 이어지는 줄이라 바탕만 칠해요.
  private func paint(_ line: Patch.Line, in fragment: NSRect, isFirst: Bool) {
    let row = NSRect(x: 0, y: fragment.minY, width: bounds.width, height: fragment.height)
    let color = line.mark.color
    if let tint = color?.withAlphaComponent(0.13) ?? (line.mark == .aside ? NSColor(Theme.hovered) : nil) {
      tint.setFill()
      row.fill(using: .sourceOver)
    }
    guard isFirst else { return }
    for (column, number) in [line.before, line.after].enumerated() {
      if let number {
        let digits = String(number)
        let width = Double(digits.count) * Self.digitWidth
        (digits as NSString).draw(
          at: NSPoint(x: Double(column + 1) * numberWidth - width, y: row.minY + 2),
          withAttributes: [.font: Self.numberFont, .foregroundColor: NSColor.tertiaryLabelColor],
        )
      }
    }
    if let color, let sign = line.mark.sign {
      (sign as NSString).draw(
        at: NSPoint(x: numberWidth * 2 + Self.margin, y: row.minY + 1),
        withAttributes: [.font: Self.codeFont, .foregroundColor: color],
      )
    }
  }
}

extension Patch.Mark {
  fileprivate var color: NSColor? {
    switch self {
    case .added: NSColor(Theme.passed)
    case .removed: NSColor(Theme.returned)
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
