import SwiftUI

/// 방금 보낸 결정을 잠깐 알려요. 누르면 그 결정을 다시 열어요.
struct ReceiptToast: View {
  let receipt: DecisionDesk.Receipt
  let workspace: Workspace

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: "checkmark.circle.fill").foregroundStyle(Theme.accent)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 1) {
        Text(receipt.ballot.done).fontWeight(.medium)
        Text(receipt.decision.label).font(.callout).foregroundStyle(.secondary).lineLimit(1)
      }
      Button("보기") {
        if let decision = workspace.desk.queue.decision(receipt.decision.id) {
          workspace.show(decision)
        }
        workspace.desk.dismissReceipt()
      }
      .buttonStyle(.borderless)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 10)
    .glassEffect(in: .rect(cornerRadius: 14))
    .padding(20)
    .transition(.move(edge: .bottom).combined(with: .opacity))
    .task(id: receipt) {
      do { try await Task.sleep(for: .seconds(5)) } catch { return }
      workspace.desk.dismissReceipt()
    }
  }
}
