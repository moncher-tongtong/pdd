import SwiftUI

/// 5초 뒤에 사라져요. 가리키고 있으면 그대로 있어요.
struct ToastView: View {
  let toast: Toaster.Toast
  let window: WindowDesk
  @State private var isHovered = false
  @Narrow private var isNarrow
  @Fitted private var textWidth = 320

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: toast.isWarning ? "exclamationmark.triangle" : "checkmark.circle.fill")
        .foregroundStyle(toast.isWarning ? Theme.returned : Theme.accent)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 1) {
        Text(toast.title).fontWeight(.medium)
        if !toast.detail.isEmpty {
          Text(toast.detail).font(.callout).foregroundStyle(.secondary).oneLine()
        }
      }
      .frame(maxWidth: textWidth, alignment: .leading)
      .fixedSize(horizontal: !isNarrow, vertical: true)
      if let spot = toast.spot, let item = spot.item {
        Button("보기") {
          window.open(item, on: spot.page, in: spot.project)
          window.toaster.dismiss()
        }
        .buttonStyle(.touch(.borderless))
      }
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 10)
    .glassEffect(in: .rect(cornerRadius: 14))
    .onHover { isHovered = $0 }
    .padding(20)
    .task(id: isHovered) {
      guard !isHovered else { return }
      do { try await Task.sleep(for: .seconds(5)) } catch { return }
      window.toaster.dismiss()
    }
  }
}
