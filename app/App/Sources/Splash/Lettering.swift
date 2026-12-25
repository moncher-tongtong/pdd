import SwiftUI

/// 붓을 떼지 않고 고리를 지으며 한 줄로 쓰는 앱의 이름 ‘nod’예요. 아이콘은 첫 글자에서 들어오는 획을 뺀 `n`이에요.
@Animatable
struct Lettering: Shape {
  /// 글씨의 너비와 높이의 비율이에요.
  static let ratio = box.width / box.height

  private static let lineWidth = 20.0
  /// 붓의 굵기까지 담는 자리예요. 획은 (0, 0)에서 (577, 240) 사이를 지나요.
  private static let box = CGRect(x: 0, y: 0, width: 577, height: 240)
    .insetBy(dx: -lineWidth / 2, dy: -lineWidth / 2)

  /// 획을 잇는 곡선이에요. 저마다 앞 곡선이 끝난 곳에서 시작해요.
  private static let curves: [(
    control1: SIMD2<Double>,
    control2: SIMD2<Double>,
    end: SIMD2<Double>,
  )] = [
    ([32, 240], [56, 212], [64, 180]),
    ([68, 162], [76, 140], [94, 140]),
    ([110, 140], [115, 159], [114, 175]),
    ([113, 197], [111, 218], [110, 240]),
    ([111, 223], [112, 207], [113, 190]),
    ([115, 164], [135, 140], [161, 140]),
    ([186, 140], [205, 160], [203, 185]),
    ([203, 190], [203, 195], [202, 200]),
    ([201, 222], [216, 240], [238, 240]),
    ([254, 240], [269, 240], [285, 240]),
    ([314, 240], [339, 217], [341, 188]),
    ([343, 159], [320, 136], [291, 136]),
    ([262, 136], [237, 159], [235, 188]),
    ([233, 217], [256, 240], [285, 240]),
    ([333, 240], [382, 240], [430, 240]),
    ([459, 240], [484, 217], [486, 188]),
    ([488, 159], [465, 136], [436, 136]),
    ([407, 136], [382, 159], [380, 188]),
    ([378, 217], [401, 240], [430, 240]),
    ([474, 240], [494, 188], [506, 145]),
    ([516, 108], [532, 72], [534, 35]),
    ([535, 19], [531, 0], [514, 0]),
    ([499, 0], [494, 19], [493, 35]),
    ([490, 89], [487, 144], [484, 198]),
    ([482, 220], [498, 240], [520, 240]),
    ([542, 240], [561, 225], [577, 210]),
  ]

  private static let line = Path { path in
    path.move(to: CGPoint(x: 0, y: 240))
    for curve in curves {
      path.addCurve(
        to: CGPoint(x: curve.end.x, y: curve.end.y),
        control1: CGPoint(x: curve.control1.x, y: curve.control1.y),
        control2: CGPoint(x: curve.control2.x, y: curve.control2.y),
      )
    }
  }

  /// 0이면 쓰기 전이고 1이면 다 쓴 거예요.
  var progress: Double

  func path(in rect: CGRect) -> Path {
    let scale = rect.width / Self.box.width
    return Self.line
      .trimmedPath(from: 0, to: progress)
      .strokedPath(StrokeStyle(lineWidth: Self.lineWidth, lineCap: .round, lineJoin: .round))
      .applying(
        CGAffineTransform(translationX: rect.minX, y: rect.minY)
          .scaledBy(x: scale, y: scale)
          .translatedBy(x: -Self.box.minX, y: -Self.box.minY)
      )
  }
}
