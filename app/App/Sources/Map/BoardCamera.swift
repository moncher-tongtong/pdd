import CoreGraphics

/// 판을 얼마나 키워서 어디를 보는지예요.
struct BoardCamera: Equatable {
  // 맵의 글자는 13pt예요. 손가락으로 누르는 기기에서는 더 크게 보고, 더 멀리까지 물러나요.
  #if os(macOS)
  private static let scales = 0.4 ... 2.0
  /// 맞춰 놓을 때 가장 크게 키우는 만큼이에요.
  static let natural = 1.0
  /// 이보다 작으면 글자를 읽을 수 없어요.
  private static let legible = 0.6
  #else
  private static let scales = 0.25 ... 3.0
  static let natural = 1.3
  private static let legible = 0.8
  #endif

  /// 맞춰 놓을 때 가장자리에 띄우는 틈이에요.
  private static let gap = 24.0

  let scale: Double
  /// 키운 내용의 왼쪽 위에서 잰, 지금 보이는 자리의 왼쪽 위예요.
  let origin: CGPoint

  /// 다 보이게 놓아요. 글자를 읽을 수 없을 만큼 작아지면 너비에만 맞추고 위에서부터 보여 줘요.
  static func fitting(_ content: CGSize, in viewport: CGSize) -> BoardCamera {
    let width = viewport.width / (content.width + gap * 2)
    let height = viewport.height / (content.height + gap * 2)
    let whole = min(natural, width, height)
    let isWhole = whole >= legible
    let scale = isWhole ? whole : min(natural, max(legible, width))
    return BoardCamera(scale: scale, origin: CGPoint(
      x: (content.width * scale - viewport.width) / 2,
      y: isWhole ? (content.height * scale - viewport.height) / 2 : -gap,
    ))
  }

  /// `anchor`에 보이는 것이 그 자리에 머물게 키워요.
  func scaled(by factor: Double, around anchor: CGPoint) -> BoardCamera {
    let next = min(Self.scales.upperBound, max(Self.scales.lowerBound, scale * factor))
    let ratio = next / scale
    return BoardCamera(scale: next, origin: CGPoint(
      x: (origin.x + anchor.x) * ratio - anchor.x,
      y: (origin.y + anchor.y) * ratio - anchor.y,
    ))
  }

  /// 내용을 끈 만큼 따라가요.
  func dragged(by translation: CGPoint) -> BoardCamera {
    BoardCamera(
      scale: scale,
      origin: CGPoint(x: origin.x - translation.x, y: origin.y - translation.y),
    )
  }

  /// 내용의 한 곳이 가려져 있으면 보일 만큼만 옮겨요. 아래쪽은 버튼에 가리지 않게 더 띄워요.
  func revealing(_ rect: CGRect, in viewport: CGSize) -> BoardCamera {
    let left = rect.minX * scale - Self.gap
    let right = rect.maxX * scale + Self.gap
    let top = rect.minY * scale - Self.gap
    let bottom = rect.maxY * scale + Self.gap * 2.5
    return BoardCamera(scale: scale, origin: CGPoint(
      x: min(left, max(origin.x, right - viewport.width)),
      y: min(top, max(origin.y, bottom - viewport.height)),
    ))
  }

  /// 보이는 자리의 한가운데에는 늘 내용이 있게 옮겨요.
  func kept(on content: CGSize, in viewport: CGSize) -> BoardCamera {
    let middle = CGPoint(x: viewport.width / 2, y: viewport.height / 2)
    return BoardCamera(scale: scale, origin: CGPoint(
      x: min(content.width * scale, max(0, origin.x + middle.x)) - middle.x,
      y: min(content.height * scale, max(0, origin.y + middle.y)) - middle.y,
    ))
  }

  func moved(toward target: BoardCamera, by part: Double) -> BoardCamera {
    BoardCamera(scale: scale + (target.scale - scale) * part, origin: CGPoint(
      x: origin.x + (target.origin.x - origin.x) * part,
      y: origin.y + (target.origin.y - origin.y) * part,
    ))
  }

  /// 이만큼 큰 내용이 조금이라도 보이는지예요.
  func shows(_ content: CGSize, in viewport: CGSize) -> Bool {
    let whole = CGRect(x: 0, y: 0, width: content.width * scale, height: content.height * scale)
    return CGRect(origin: origin, size: viewport).intersects(whole)
  }
}
