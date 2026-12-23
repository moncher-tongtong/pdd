import PDDApi
import SwiftUI

/// 확정하거나 답을 정해요. 까닭을 적어 AI에게 돌려보낼 수도 있어요.
struct DecideBar: View {
  let decision: Decision
  @Bindable var desk: DecisionDesk

  private var sending: Ballot? {
    desk.queue.sending?.id == decision.id ? desk.queue.sending?.ballot : nil
  }

  private var isGivingBack: Bool {
    if case .giveBack = sending { true } else { false }
  }

  private var answer: Binding<String> {
    Binding { desk.answer(to: decision) } set: { desk.write($0, to: decision.id) }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let blocked = decision.blocked {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          if decision.doing != nil {
            ProgressView().controlSize(.mini)
          }
          Text(blocked).foregroundStyle(.secondary)
        }
      }
      if let refusal = desk.queue.refusal, refusal.id == decision.id {
        RefusalLabel(reason: refusal.reason)
      }
      if decision.ask != nil {
        TextField("정할 답", text: answer, prompt: Text("정할 답을 적어요"), axis: .vertical)
          .textFieldStyle(.plain)
          .lineLimit(1 ... 6)
          .lineSpacing(3)
          .disabled(!desk.canDecide)
          .padding(.bottom, 2)
      }
      HStack(spacing: 8) {
        Button { desk.isGivingBack = true } label: {
          KeyLabel(title: "돌려보내기", keys: "⌘⌫", isBusy: isGivingBack)
        }
        .buttonStyle(.plain)
        .disabled(!desk.canDecide)
        .popover(isPresented: $desk.isGivingBack, arrowEdge: .top) {
          GiveBackForm(kind: decision.kind) { reason in
            Task { await desk.giveBack(reason) }
          }
        }
        Spacer(minLength: 0)
        Button { Task { await desk.approve() } } label: {
          KeyLabel(
            title: decision.ask == nil ? "확정하기" : "이대로 정하기",
            keys: "⌘↩",
            isBusy: sending != nil && !isGivingBack,
          )
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.capsule)
        .disabled(!desk.canApprove)
        .layoutPriority(1)
      }
    }
    .floatingBar()
  }
}
