import PDDApi
import SwiftUI

/// 확정하거나 답을 정해요. 까닭을 적어 AI에게 돌려보낼 수도 있어요.
struct DecideBar: View {
  let decision: Decision
  let queue: DecisionQueue
  @State private var answer: String
  @State private var isGivingBack = false

  init(decision: Decision, queue: DecisionQueue) {
    self.decision = decision
    self.queue = queue
    _answer = State(initialValue: decision.proposedAnswer)
  }

  private var sending: Ballot? {
    queue.sending?.id == decision.id ? queue.sending?.ballot : nil
  }

  private var isDisabled: Bool {
    decision.blocked != nil || queue.sending != nil
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      if let blocked = decision.blocked {
        Text(blocked).foregroundStyle(.secondary)
      }
      if let refusal = queue.refusal, refusal.id == decision.id {
        Label(refusal.reason, systemImage: "exclamationmark.triangle").foregroundStyle(.red)
      }
      if decision.ask != nil {
        VStack(alignment: .leading, spacing: 4) {
          Text("정할 답").font(.callout).foregroundStyle(.secondary)
          TextField("정할 답", text: $answer, axis: .vertical)
            .textFieldStyle(.plain)
            .lineLimit(1 ... 6)
            .disabled(isDisabled)
        }
      }
      HStack {
        Button("돌려보내기", systemImage: "arrow.uturn.backward") { isGivingBack = true }
          .buttonStyle(.bordered)
          .popover(isPresented: $isGivingBack, arrowEdge: .top) {
            GiveBackForm(kind: decision.kind) { reason in
              isGivingBack = false
              send(.giveBack(reason: reason))
            }
          }
        Spacer()
        if let sending {
          ProgressView().controlSize(.small)
          Text(sending.progress).foregroundStyle(.secondary)
        }
        if decision.ask == nil {
          Button("확정하기", systemImage: "checkmark") { send(.approve) }
            .buttonStyle(.borderedProminent)
        } else {
          Button("이대로 정하기", systemImage: "checkmark") { send(.answer(answer)) }
            .buttonStyle(.borderedProminent)
            .disabled(answer.isBlank)
        }
      }
      .controlSize(.large)
      .buttonBorderShape(.capsule)
      .disabled(isDisabled)
    }
    .padding(16)
    .glassEffect(in: .rect(cornerRadius: 22))
    .frame(maxWidth: 720)
    .padding([.horizontal, .bottom], 20)
  }

  private func send(_ ballot: Ballot) {
    Task { await queue.send(ballot, to: decision.id) }
  }
}
