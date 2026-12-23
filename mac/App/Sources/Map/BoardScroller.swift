import AppKit

/// 두 손가락으로 밀고 벌리고, 끌어서도 옮기는 판이에요. 벌리면 커서가 있는 자리를 중심으로 커져요.
///
/// `NSScrollView`의 확대는 SwiftUI로 그린 내용의 글자를 흐리게 하고 누른 자리도 어긋나게 해요. 그래서 미는 것만 맡기고, 내용이 `zoom`을 보고 스스로 커져요.
final class BoardScroller: NSScrollView {
  /// 내용 둘레의 빈 자리예요. 패널이 열려 판이 좁아져도 보던 자리가 움직이지 않게 넉넉히 둬요.
  static let margin = 1500.0
  private static let scales = 0.4 ... 2.0
  /// 맞춰 놓을 때 가장자리에 띄우는 틈이에요.
  private static let gap = 24.0

  let zoom: BoardZoom = .init()
  private var content: CGSize = .zero
  private var isPlaced = false
  private var gliding: Task<Void, Never>?

  /// 내용의 왼쪽 위에서 잰, 지금 보이는 자리예요.
  private var origin: CGPoint {
    CGPoint(x: documentVisibleRect.minX - Self.margin, y: documentVisibleRect.minY - Self.margin)
  }

  private var center: CGPoint {
    CGPoint(x: contentSize.width / 2, y: contentSize.height / 2)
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
    if !isPlaced, contentSize.width > 0, contentSize.height > 0 {
      isPlaced = true
      place(fitted())
    }
  }

  override func scrollWheel(with event: NSEvent) {
    gliding?.cancel()
    super.scrollWheel(with: event)
  }

  override func magnify(with event: NSEvent) {
    gliding?.cancel()
    place(scaled(by: 1 + event.magnification, around: point(of: event)))
  }

  override func smartMagnify(with event: NSEvent) {
    zoom.scale == 1 ? fit() : glide(to: scaled(by: 1 / zoom.scale, around: point(of: event)))
  }

  /// 내용의 크기가 바뀌어 하나도 보이지 않게 되면 다시 맞춰요.
  func resize(to size: CGSize) {
    guard size != content else { return }
    content = size
    place(Camera(scale: zoom.scale, origin: origin))
    let shown = CGRect(origin: origin, size: contentSize)
    if isPlaced, !shown.intersects(CGRect(origin: .zero, size: size * zoom.scale)) {
      place(fitted())
    }
  }

  func zoom(by factor: Double) {
    glide(to: scaled(by: factor, around: center))
  }

  func fit() {
    glide(to: fitted())
  }

  /// 내용의 한 곳이 가려져 있으면 보일 만큼만 옮겨요. 아래쪽은 버튼에 가리지 않게 더 띄워요.
  func reveal(_ rect: CGRect) {
    let scale = zoom.scale
    let left = rect.minX * scale - Self.gap
    let right = rect.maxX * scale + Self.gap
    let top = rect.minY * scale - Self.gap
    let bottom = rect.maxY * scale + Self.gap * 2.5
    let target = CGPoint(
      x: min(left, max(origin.x, right - contentSize.width)),
      y: min(top, max(origin.y, bottom - contentSize.height)),
    )
    if target != origin {
      glide(to: Camera(scale: scale, origin: target))
    }
  }

  /// 다 보이게 놓아요. 글자를 읽을 수 없을 만큼 작아지면 너비에만 맞추고 위에서부터 보여 줘요.
  private func fitted() -> Camera {
    let width = contentSize.width / (content.width + Self.gap * 2)
    let height = contentSize.height / (content.height + Self.gap * 2)
    let whole = min(1, width, height)
    let scale = whole >= 0.6 ? whole : min(1, max(0.6, width))
    let size = content * scale
    return Camera(scale: scale, origin: CGPoint(
      x: (size.width - contentSize.width) / 2,
      y: whole >= 0.6 ? (size.height - contentSize.height) / 2 : -Self.gap,
    ))
  }

  /// `anchor`에 보이는 것이 그 자리에 머물게 키워요.
  private func scaled(by factor: Double, around anchor: CGPoint) -> Camera {
    let scale = min(Self.scales.upperBound, max(Self.scales.lowerBound, zoom.scale * factor))
    let ratio = scale / zoom.scale
    return Camera(scale: scale, origin: CGPoint(
      x: (origin.x + anchor.x) * ratio - anchor.x,
      y: (origin.y + anchor.y) * ratio - anchor.y,
    ))
  }

  private func point(of event: NSEvent) -> CGPoint {
    let point = contentView.convert(event.locationInWindow, from: nil)
    return CGPoint(x: point.x - documentVisibleRect.minX, y: point.y - documentVisibleRect.minY)
  }

  private func place(_ camera: Camera) {
    zoom.scale = camera.scale
    let size = content * camera.scale
    documentView?.setFrameSize(CGSize(
      width: size.width + Self.margin * 2,
      height: size.height + Self.margin * 2,
    ))
    contentView.scroll(to: CGPoint(
      x: camera.origin.x + Self.margin,
      y: camera.origin.y + Self.margin,
    ))
  }

  private func glide(to target: Camera) {
    let start = Camera(scale: zoom.scale, origin: origin)
    let began = ContinuousClock.now
    gliding?.cancel()
    gliding = Task {
      while !Task.isCancelled {
        let elapsed = min(1, (ContinuousClock.now - began) / .milliseconds(220))
        place(start.moved(toward: target, by: 1 - pow(1 - elapsed, 3)))
        guard elapsed < 1 else { return }
        do { try await Task.sleep(for: .milliseconds(8)) } catch { return }
      }
    }
  }

  @objc
  private func pan(_ recognizer: NSPanGestureRecognizer) {
    gliding?.cancel()
    let moved = recognizer.translation(in: self)
    recognizer.setTranslation(.zero, in: self)
    place(Camera(
      scale: zoom.scale,
      origin: CGPoint(x: origin.x - moved.x, y: origin.y - moved.y),
    ))
  }

  /// 얼마나 키워서 어디를 보는지예요.
  private struct Camera {
    let scale: Double
    /// 키운 내용의 왼쪽 위에서 잰 자리예요.
    let origin: CGPoint

    func moved(toward target: Camera, by part: Double) -> Camera {
      Camera(scale: scale + (target.scale - scale) * part, origin: CGPoint(
        x: origin.x + (target.origin.x - origin.x) * part,
        y: origin.y + (target.origin.y - origin.y) * part,
      ))
    }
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

extension CGSize {
  fileprivate static func * (size: CGSize, scale: Double) -> CGSize {
    CGSize(width: size.width * scale, height: size.height * scale)
  }
}
