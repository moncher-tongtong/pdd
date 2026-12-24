#if os(macOS)
import AppKit

/// 두 손가락으로 밀고 벌리고, 끌어서도 옮기는 판이에요. 벌리면 커서가 있는 자리를 중심으로 커져요.
///
/// `NSScrollView`의 확대는 SwiftUI로 그린 내용의 글자를 흐리게 하고 누른 자리도 어긋나게 해요. 그래서 미는 것만 맡기고, 내용이 `zoom`을 보고 스스로 커져요.
final class BoardScroller: NSScrollView, BoardStage {
  /// 내용 둘레의 빈 자리예요. 패널이 열려 판이 좁아져도 보던 자리가 움직이지 않게 넉넉히 둬요.
  static let margin = 1500.0

  let zoom: BoardZoom = .init()
  var content: CGSize = .zero
  var isPlaced = false
  var gliding: Task<Void, Never>?
  var revealed: (rect: CGRect, viewport: CGSize)?

  var viewport: CGSize {
    contentSize
  }

  var camera: BoardCamera {
    BoardCamera(scale: zoom.scale, origin: CGPoint(
      x: documentVisibleRect.minX - Self.margin,
      y: documentVisibleRect.minY - Self.margin,
    ))
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    drawsBackground = false
    let drag = NSPanGestureRecognizer(target: self, action: #selector(pan))
    drag.delegate = self
    addGestureRecognizer(drag)
  }

  @available(*, unavailable)
  required init?(coder _: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func layout() {
    super.layout()
    settle()
  }

  override func scrollWheel(with event: NSEvent) {
    release()
    super.scrollWheel(with: event)
  }

  override func magnify(with event: NSEvent) {
    release()
    place(camera.scaled(by: 1 + event.magnification, around: point(of: event)))
  }

  override func smartMagnify(with event: NSEvent) {
    zoom(at: point(of: event))
  }

  func place(_ camera: BoardCamera) {
    zoom.scale = camera.scale
    documentView?.setFrameSize(CGSize(
      width: content.width * camera.scale + Self.margin * 2,
      height: content.height * camera.scale + Self.margin * 2,
    ))
    contentView.scroll(to: CGPoint(
      x: camera.origin.x + Self.margin,
      y: camera.origin.y + Self.margin,
    ))
  }

  private func point(of event: NSEvent) -> CGPoint {
    let point = contentView.convert(event.locationInWindow, from: nil)
    return CGPoint(x: point.x - documentVisibleRect.minX, y: point.y - documentVisibleRect.minY)
  }

  @objc
  private func pan(_ recognizer: NSPanGestureRecognizer) {
    release()
    let moved = recognizer.translation(in: self)
    recognizer.setTranslation(.zero, in: self)
    place(camera.dragged(by: moved))
  }
}

extension BoardScroller: NSGestureRecognizerDelegate {
  /// 카드 위에서 끌기 시작해도 판을 옮겨요. 끌지 않고 뗐을 때만 카드를 누른 것이 돼요.
  func gestureRecognizer(
    _: NSGestureRecognizer,
    shouldBeRequiredToFailBy _: NSGestureRecognizer,
  ) -> Bool {
    true
  }
}
#endif
