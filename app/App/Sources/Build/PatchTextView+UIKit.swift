#if !os(macOS)
import UIKit

/// 바뀐 줄의 글자를 고를 수 있게 놓고, 그 뒤를 `PatchInk`로 그려요.
final class PatchTextView: UITextView {
  /// 뷰에 그리면 긴 파일의 그림을 통째로 들고 있어야 해서, 보이는 만큼만 글자와 함께 그리는 곳에서 그려요.
  private final class Layout: NSLayoutManager {
    var ink: PatchInk?

    override func drawBackground(forGlyphRange glyphs: NSRange, at origin: CGPoint) {
      super.drawBackground(forGlyphRange: glyphs, at: origin)
      if let ink, let container = textContainers.first {
        ink.paint(glyphs, of: self, width: origin.x + container.size.width + PatchInk.margin)
      }
    }
  }

  private let layout: Layout = .init()

  init() {
    let storage = NSTextStorage()
    let container = NSTextContainer()
    container.lineFragmentPadding = 0
    storage.addLayoutManager(layout)
    layout.addTextContainer(container)
    super.init(frame: .zero, textContainer: container)
    container.widthTracksTextView = false
    isEditable = false
    isScrollEnabled = false
    backgroundColor = .clear
  }

  @available(*, unavailable)
  required init?(coder _: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  func show(_ patch: Patch, scale: Double) {
    guard patch != layout.ink?.patch || scale != layout.ink?.scale else { return }
    let ink = PatchInk(patch, scale: scale)
    layout.ink = ink
    textContainerInset = UIEdgeInsets(top: 0, left: ink.textStart, bottom: 0, right: 0)
    textStorage.setAttributedString(ink.text)
  }

  var unfoldedSize: CGSize {
    layout.ink?.unfoldedSize(in: textContainer) ?? .zero
  }

  func height(fitting width: Double) -> Double {
    layout.ink?.height(fitting: width, in: textContainer) ?? 0
  }
}
#endif
