import SwiftUI

/// 글이나 적는 칸의 오른쪽 끝에 짧은 것을 놓아요. 앞의 것이 제 최소 폭보다 좁아지면 짧은 것을 아래로 내려요.
struct WrapRow: Layout {
  var alignment: VerticalAlignment = .firstTextBaseline

  func sizeThatFits(
    proposal: ProposedViewSize,
    subviews: Subviews,
    cache _: inout (),
  ) -> CGSize {
    let (lead, tail) = frames(of: subviews, in: proposal.width)
    return CGSize(
      width: max(proposal.width ?? 0, lead.maxX, tail.maxX),
      height: max(lead.maxY, tail.maxY),
    )
  }

  func placeSubviews(
    in bounds: CGRect,
    proposal _: ProposedViewSize,
    subviews: Subviews,
    cache _: inout (),
  ) {
    let (lead, tail) = frames(of: subviews, in: bounds.width)
    for (subview, frame) in zip(subviews, [lead, tail]) {
      subview.place(
        at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
        proposal: ProposedViewSize(frame.size),
      )
    }
  }

  private func frames(of subviews: Subviews, in width: CGFloat?) -> (lead: CGRect, tail: CGRect) {
    let lead = subviews[0]
    let tail = subviews[1]
    let side = tail.sizeThatFits(.unspecified)
    let rest = width.map { $0 - side.width - 12 }
    if let width, let rest, rest < lead.sizeThatFits(.zero).width {
      let whole = ProposedViewSize(width: width, height: nil)
      let top = CGRect(origin: .zero, size: lead.sizeThatFits(whole))
      return (top, CGRect(origin: CGPoint(x: 0, y: top.maxY + 8), size: tail.sizeThatFits(whole)))
    }
    let first = lead.dimensions(in: ProposedViewSize(width: rest, height: nil))
    let last = tail.dimensions(in: ProposedViewSize(side))
    let line = max(first[alignment], last[alignment])
    return (
      CGRect(x: 0, y: line - first[alignment], width: first.width, height: first.height),
      CGRect(
        x: rest.map { $0 + 12 } ?? first.width + 12,
        y: line - last[alignment],
        width: last.width,
        height: last.height,
      ),
    )
  }
}
