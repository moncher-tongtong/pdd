import SwiftUI

/// 바뀐 줄을 보여 줘요. 긴 줄은 접혀서 옆으로 밀지 않아도 되고, 여러 줄에 걸쳐 글자를 고를 수 있어요.
struct PatchView: NSViewRepresentable {
  let patch: Patch

  func makeNSView(context _: Context) -> PatchTextView {
    PatchTextView(usingTextLayoutManager: false)
  }

  func updateNSView(_ view: PatchTextView, context _: Context) {
    view.show(patch)
  }

  func sizeThatFits(
    _ proposal: ProposedViewSize,
    nsView: PatchTextView,
    context _: Context,
  ) -> CGSize? {
    // 폭을 정하지 않고 물을 때마다 줄을 다시 접으면 느려서, 정해서 물을 때만 재요.
    guard let width = proposal.width, width.isFinite, width > 0 else { return nil }
    return CGSize(width: width, height: nsView.height(fitting: width))
  }
}
