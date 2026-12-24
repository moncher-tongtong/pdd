import SwiftUI

/// 바뀐 줄을 여러 줄에 걸쳐 글자를 고를 수 있게 보여 줘요.
struct PatchView {
  let patch: Patch
  /// 글자를 키운 만큼이에요.
  let scale: Double
  /// 있으면 긴 줄을 접지 않고, 짧은 줄도 이 폭은 채워요.
  var room: Double?

  @MainActor
  private func size(of view: PatchTextView, in proposal: ProposedViewSize) -> CGSize? {
    if let room {
      let size = view.unfoldedSize
      return CGSize(width: max(size.width, room), height: size.height)
    }
    // 폭을 정하지 않고 물을 때마다 줄을 다시 접으면 느려서, 정해서 물을 때만 재요.
    guard let width = proposal.width, width.isFinite, width > 0 else { return nil }
    return CGSize(width: width, height: view.height(fitting: width))
  }
}

#if os(macOS)
extension PatchView: NSViewRepresentable {
  func makeNSView(context _: Context) -> PatchTextView {
    PatchTextView(usingTextLayoutManager: false)
  }

  func updateNSView(_ view: PatchTextView, context _: Context) {
    view.show(patch, scale: scale)
  }

  func sizeThatFits(
    _ proposal: ProposedViewSize,
    nsView: PatchTextView,
    context _: Context,
  ) -> CGSize? {
    size(of: nsView, in: proposal)
  }
}
#else
extension PatchView: UIViewRepresentable {
  func makeUIView(context _: Context) -> PatchTextView {
    PatchTextView()
  }

  func updateUIView(_ view: PatchTextView, context _: Context) {
    view.show(patch, scale: scale)
  }

  func sizeThatFits(
    _ proposal: ProposedViewSize,
    uiView: PatchTextView,
    context _: Context,
  ) -> CGSize? {
    size(of: uiView, in: proposal)
  }
}
#endif
