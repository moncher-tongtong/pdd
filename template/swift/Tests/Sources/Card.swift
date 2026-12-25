import CoreGraphics

/// 제목과 같은 카드에 있는 것을 자리로 골라요. 세로 자리는 아래로 갈수록 커야 해요.
struct Card {
  let title: CGRect
  /// 화면에 있는 모든 것의 자리예요.
  let screen: [CGRect]

  /// 이 카드에 있는 것이 `places`의 몇 번째인지예요.
  ///
  /// 카드가 되풀이되면 제목과 단추의 사이가 카드마다 같아요. 그래서 어느 단추에서나 그만큼 떨어진 곳에 무언가 있는 것을 골라요. 그런
  /// 것이 없으면 가장 가까운 것이에요. 제목은 앞 카드의 단추와 더 가까울 때가 많아서 제목보다 위에 있는 것은 치지 않아요. 고른 것이 다른
  /// 카드의 것이면 이 카드에는 없는 것이에요.
  func indices(in places: [CGRect]) -> [Int] {
    var found = places.indices.filter { places[$0].maxY > title.minY }
    if places.count > 1, let own = places.firstIndex(where: { isRepeated($0, in: places) }) {
      found = [own]
    }
    let nearest = found.map { distance(to: places[$0]) }.min() ?? 0
    return found.filter { distance(to: places[$0]) < nearest + 1 && !isInOther(places[$0]) }
  }

  /// 이 제목과 `place` 사이에 다른 카드의 제목이 있어요. 카드를 자리로만 알아봐요. 분명하지 않으면 같은 카드로 봐요.
  private func isInOther(_ place: CGRect) -> Bool {
    // 제목과 나란하면 한 줄에 이름과 단추를 둔 것이에요.
    guard title.maxY <= place.minY else { return false }
    return otherTitles.contains { other in
      if other.isAligned(with: title) {
        // 카드 안에서 띄운 묶음은 `place`도 그만큼 띄워요.
        return title.maxY <= other.minY && other.minY <= place.midY
          && (place.minY < other.maxY || space(above: place) + 1 < space(above: other))
      }
      return abs(other.minY - title.minY) < 1
        && (title.maxX <= other.minX && other.minX <= place.midX
          || other.maxX <= title.minX && place.midX <= other.maxX)
    }
  }

  /// 높이가 제목과 같아요. 바로 아래에 있는 것도 제목의 아래에 있는 것과 같은 만큼 떨어져 같은 쪽에 맞춰져 있어요. 카드 안에서 이어지는
  /// 글은 위와도 그만큼만 떨어져 있어서 제목이 아니에요.
  private var otherTitles: [CGRect] {
    guard let next = screen.next(below: title) else { return [] }
    let gap = next.minY - title.maxY
    return screen.filter { one in
      guard
        abs(one.height - title.height) < 1,
        one != title,
        let after = screen.next(below: one)
      else { return false }
      return abs(after.height - next.height) < 1 && abs(after.minY - one.maxY - gap) < 1
        && !title.edges(with: next).isDisjoint(with: one.edges(with: after))
        && space(above: one) > gap + 1
    }
  }

  private func space(above one: CGRect) -> CGFloat {
    one.minY - (screen.filter { $0.isAbove(one) }.map(\.maxY).max() ?? -.infinity)
  }

  private func isRepeated(_ place: CGRect, in places: [CGRect]) -> Bool {
    places.allSatisfy { other in
      let across = other.midX - place.midX
      let down = other.midY - place.midY
      return screen.contains { one in
        one.isAligned(with: title.offsetBy(dx: across, dy: 0))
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

extension CGRect {
  /// 제목은 길이가 저마다 달라서 어느 한쪽 끝이나 가운데만 맞으면 돼요.
  fileprivate func isAligned(with other: CGRect) -> Bool { !edges(with: other).isEmpty }

  fileprivate func edges(with other: CGRect) -> Set<KeyPath<CGRect, CGFloat>> {
    Set([\CGRect.minX, \.midX, \.maxX]).filter { abs(self[keyPath: $0] - other[keyPath: $0]) < 1 }
  }

  fileprivate func isAbove(_ other: CGRect) -> Bool {
    maxY < other.minY + 1 && minX < other.maxX && other.minX < maxX
  }
}

extension [CGRect] {
  fileprivate func next(below title: CGRect) -> CGRect? {
    filter { title.isAbove($0) }.min { $0.minY < $1.minY }
  }
}
