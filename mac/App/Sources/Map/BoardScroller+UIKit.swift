#if !os(macOS)
import UIKit

/// 손가락으로 끌고 벌리는 판이에요. 두 번 두드리면 본래 크기와 전체 보기를 오가요.
///
/// 확대는 맥의 `BoardScroller`처럼 내용이 `zoom`을 보고 스스로 커지는 것으로 해요. `UIScrollView`의 확대도 글자를 흐리게 해요.
final class BoardScroller: UIScrollView, BoardStage {
  static let margin = 1500.0

  let zoom: BoardZoom = .init()
  var content: CGSize = .zero
  var isPlaced = false
  var gliding: Task<Void, Never>?
  var revealed: (rect: CGRect, viewport: CGSize)?
  /// 벌리던 손가락의 가운데와 수예요.
  private var pinched: (at: CGPoint, touches: Int) = (.zero, 0)

  var viewport: CGSize {
    bounds.inset(by: safeAreaInsets).size
  }

  var camera: BoardCamera {
    camera(at: contentOffset)
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    contentInsetAdjustmentBehavior = .never
    showsHorizontalScrollIndicator = false
    showsVerticalScrollIndicator = false
    scrollsToTop = false
    delegate = self
    panGestureRecognizer.maximumNumberOfTouches = 1
    panGestureRecognizer.addTarget(self, action: #selector(pan))
    addGestureRecognizer(UIPinchGestureRecognizer(target: self, action: #selector(pinch)))
    let double = LooseTapRecognizer(target: self, action: #selector(doubleTap))
    double.numberOfTapsRequired = 2
    addGestureRecognizer(double)
  }

  @available(*, unavailable)
  required init?(coder _: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    settle()
  }

  func place(_ camera: BoardCamera) {
    zoom.scale = camera.scale
    contentSize = CGSize(
      width: content.width * camera.scale + Self.margin * 2,
      height: content.height * camera.scale + Self.margin * 2,
    )
    subviews.first?.frame = CGRect(origin: .zero, size: contentSize)
    contentOffset = offset(of: camera)
  }

  /// 노치나 탭 막대에 가리지 않는 자리에서 재요.
  private func camera(at offset: CGPoint) -> BoardCamera {
    BoardCamera(scale: zoom.scale, origin: CGPoint(
      x: offset.x + safeAreaInsets.left - Self.margin,
      y: offset.y + safeAreaInsets.top - Self.margin,
    ))
  }

  private func offset(of camera: BoardCamera) -> CGPoint {
    CGPoint(
      x: camera.origin.x + Self.margin - safeAreaInsets.left,
      y: camera.origin.y + Self.margin - safeAreaInsets.top,
    )
  }

  @objc
  private func pan() {
    release()
  }

  /// 벌리면서 옮기면 함께 따라가요. 손가락 하나를 먼저 떼면 가운데가 튀어서, 수가 바뀔 때마다 다시 재요.
  @objc
  private func pinch(_ recognizer: UIPinchGestureRecognizer) {
    release()
    let point = point(of: recognizer)
    let isSteady = recognizer.state != .began && recognizer.numberOfTouches == pinched.touches
    let start = isSteady ? pinched.at : point
    let moved = CGPoint(x: point.x - start.x, y: point.y - start.y)
    place(camera.dragged(by: moved).scaled(by: recognizer.scale, around: point))
    pinched = (point, recognizer.numberOfTouches)
    recognizer.scale = 1
  }

  @objc
  private func doubleTap(_ recognizer: UITapGestureRecognizer) {
    zoom(at: point(of: recognizer))
  }

  /// 가리지 않는 자리의 왼쪽 위에서 잰 자리예요.
  private func point(of recognizer: UIGestureRecognizer) -> CGPoint {
    let point = recognizer.location(in: self)
    return CGPoint(
      x: point.x - bounds.minX - safeAreaInsets.left,
      y: point.y - bounds.minY - safeAreaInsets.top,
    )
  }
}

extension BoardScroller: UIScrollViewDelegate {
  /// 세게 튕겨도 내용을 잃어버리지 않는 자리에서 멈춰요.
  func scrollViewWillEndDragging(
    _: UIScrollView,
    withVelocity _: CGPoint,
    targetContentOffset target: UnsafeMutablePointer<CGPoint>,
  ) {
    target.pointee = offset(of: camera(at: target.pointee).kept(on: content, in: viewport))
  }
}

/// SwiftUI로 그린 버튼이 먼저 눌려도 두 번 두드린 것을 알아봐요.
private final class LooseTapRecognizer: UITapGestureRecognizer {
  override func canPrevent(_: UIGestureRecognizer) -> Bool {
    false
  }

  override func canBePrevented(by _: UIGestureRecognizer) -> Bool {
    false
  }
}
#endif
