import UIKit

/// 화면의 한 곳을 찍은 것이에요. 작게 줄여 두어서 글자의 테두리처럼 찍을 때마다 달라지는 것은 치지 않아요.
struct Picture {
  private static let side = 48

  private var shades: [UInt8] = .init(repeating: 0, count: side * side)

  init(_ image: UIImage) {
    let side = Self.side
    guard let image = image.cgImage else { return }
    shades.withUnsafeMutableBytes { bytes in
      CGContext(
        data: bytes.baseAddress,
        width: side,
        height: side,
        bitsPerComponent: 8,
        bytesPerRow: side,
        space: CGColorSpaceCreateDeviceGray(),
        bitmapInfo: CGImageAlphaInfo.none.rawValue,
      )?.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
    }
  }

  /// 백 곳에 한 곳 넘게 눈에 띄게 달라요.
  func differs(from other: Picture) -> Bool {
    let changed = zip(shades, other.shades).count { abs(Int($0) - Int($1)) > 12 }
    return changed * 100 > shades.count
  }
}
