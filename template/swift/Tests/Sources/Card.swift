import CoreGraphics

/// 제목과 같은 카드에 있는 것을 자리로 골라요. 세로 자리는 아래로 갈수록 커야 해요.
struct Card {
  let title: CGRect
  /// 화면에 있는 모든 것의 자리예요.
  let screen: [CGRect]

  /// 이 카드에 있는 것이 `places`의 몇 번째인지예요.
  ///
  /// 카드가 되풀이되면 제목과 단추의 사이가 카드마다 같아요. 그래서 어느 단추에서나 그만큼 떨어진 곳에 무언가 있는 것을 골라요. 그런
  /// 것이 없으면 가장 가까운 것이에요. 제목은 앞 카드의 단추와 더 가까울 때가 많아서 제목보다 위에 있는 것은 치지 않아요.
  func indices(in places: [CGRect]) -> [Int] {
    if places.count > 1, let own = places.firstIndex(where: { isRepeated($0, in: places) }) {
      return [own]
    }
    let below = places.indices.filter { places[$0].maxY > title.minY }
    let nearest = below.map { distance(to: places[$0]) }.min() ?? 0
    return below.filter { distance(to: places[$0]) < nearest + 1 }
  }

  private func isRepeated(_ place: CGRect, in places: [CGRect]) -> Bool {
    places.allSatisfy { other in
      let across = other.midX - place.midX
      let down = other.midY - place.midY
      // 제목은 길이가 저마다 달라서 어느 한쪽 끝이나 가운데만 맞으면 돼요.
      return screen.contains { one in
        [\CGRect.minX, \.midX, \.maxX]
          .contains { abs(one[keyPath: $0] - title[keyPath: $0] - across) < 1 }
          && [\CGRect.minY, \.midY, \.maxY]
          .contains { abs(one[keyPath: $0] - title[keyPath: $0] - down) < 1 }
      }
    }
  }

  private func distance(to place: CGRect) -> CGFloat {
    max(place.minX - title.maxX, title.minX - place.maxX, 0)
      + max(place.minY - title.maxY, title.minY - place.maxY, 0)
  }
}
