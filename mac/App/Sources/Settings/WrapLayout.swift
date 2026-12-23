import SwiftUI

/// 옆으로 놓다가 자리가 모자라면 다음 줄로 넘겨요.
struct WrapLayout: Layout {
  private let spacing = 6.0

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout ()) -> CGSize {
    frames(of: subviews, in: proposal.width ?? .infinity)
      .reduce(CGRect.zero) { $0.union($1) }.size
  }

  func placeSubviews(
    in bounds: CGRect,
    proposal _: ProposedViewSize,
    subviews: Subviews,
    cache _: inout (),
  ) {
    for (subview, frame) in zip(subviews, frames(of: subviews, in: bounds.width)) {
      subview.place(
        at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
        proposal: ProposedViewSize(frame.size),
      )
    }
  }

  private func frames(of subviews: Subviews, in width: Double) -> [CGRect] {
    var corner = CGPoint.zero
    var height = 0.0
    return subviews.map { subview in
      let size = subview.sizeThatFits(ProposedViewSize(width: width, height: nil))
      if corner.x > 0, corner.x + size.width > width {
        corner = CGPoint(x: 0, y: corner.y + height + spacing)
        height = 0
      }
      height = max(height, size.height)
      defer { corner.x += size.width + spacing }
      return CGRect(origin: corner, size: size)
    }
  }
}
