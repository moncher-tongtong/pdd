import SwiftUI

/// 아이디어를 컨펌할 때 모여야 하는 참여자 수예요.
struct QuorumRow: View {
  let count: Double
  let desk: TeamDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      SettingsRow(
        title: "컨펌에 필요한 참여자",
        guide: "이만큼 모여야 아이디어를 컨펌하고, 바로 시작한 작업을 확정할 수 있어요.",
      ) {
        SavingMark(isSaving: desk.errands.isRunning(.quorum))
        Stepper(
          "\(count, format: .number)명",
          onIncrement: { change(by: 1) },
          onDecrement: count > 1 ? { change(by: -1) } : nil,
        )
        .monospacedDigit()
        .fixedSize()
      }
      RefusalLabel(reason: desk.errands.refusals[.quorum])
        .padding(.horizontal, 16)
        .padding(.bottom, desk.errands.refusals[.quorum] == nil ? 0 : 12)
    }
  }

  private func change(by offset: Double) {
    Task { await desk.changeQuorum(count, by: offset) }
  }
}
