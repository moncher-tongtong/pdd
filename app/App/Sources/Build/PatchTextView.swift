#if os(macOS)
import AppKit

/// 바뀐 줄의 글자를 고를 수 있게 놓고, 그 뒤를 `PatchInk`로 그려요.
final class PatchTextView: NSTextView {
  private var ink: PatchInk?

  override var textContainerOrigin: NSPoint {
    NSPoint(x: ink?.textStart ?? 0, y: 0)
  }

  func show(_ patch: Patch, scale: Double) {
    guard patch != ink?.patch || scale != ink?.scale, let textStorage else { return }
    let ink = PatchInk(patch, scale: scale)
    self.ink = ink
    isEditable = false
    drawsBackground = false
    textContainer?.lineFragmentPadding = 0
    textContainer?.widthTracksTextView = false
    textStorage.setAttributedString(ink.text)
  }

  var unfoldedSize: CGSize {
    guard let ink, let textContainer else { return .zero }
    return ink.unfoldedSize(in: textContainer)
  }

  func height(fitting width: Double) -> Double {
    guard let ink, let textContainer else { return 0 }
    return ink.height(fitting: width, in: textContainer)
  }

  override func drawBackground(in rect: NSRect) {
    super.drawBackground(in: rect)
    guard let ink, let layoutManager, let textContainer else { return }
    let shown = NSRect(x: 0, y: rect.minY, width: textContainer.size.width, height: rect.height)
    let glyphs = layoutManager.glyphRange(forBoundingRect: shown, in: textContainer)
    ink.paint(glyphs, of: layoutManager, width: bounds.width)
  }
}
#endif
