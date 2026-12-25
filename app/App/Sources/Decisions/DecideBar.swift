import SwiftUI

/// 받아들이거나 답을 정해요. 까닭을 적어 AI에게 돌려보낼 수도 있어요.
struct DecideBar: View {
  let decision: Decision
  @Bindable var desk: DecisionDesk
  @FocusState private var isAnswering: Bool
  @Environment(\.dynamicTypeSize) private var typeSize
  @Low private var isLow

  private var sending: Ballot? {
    desk.queue.sending?.id == decision.id ? desk.queue.sending?.ballot : nil
  }

  private var isGivingBack: Bool {
    if case .giveBack = sending { true } else { false }
  }

  private var answer: Binding<String> {
    Binding { desk.answer(to: decision) } set: { desk.write($0, to: decision.id) }
  }

  private var reason: Binding<String> {
    Binding { desk.reasons[decision.id] ?? "" } set: { desk.reasons[decision.id] = $0 }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      if let blocked = decision.blocked {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          if decision.doing != nil {
            BusyMark()
          }
          Text(blocked).foregroundStyle(.secondary)
        }
      }
      if let refusal = desk.queue.refusal, refusal.id == decision.id {
        RefusalLabel(reason: refusal.reason)
      }
      if decision.ask != nil {
        // 낮은 화면에서는 본문이 보이게 답과 버튼을 한 줄에 둬요.
        let layout = isLow
          ? AnyLayout(HStackLayout(spacing: 16))
          : AnyLayout(VStackLayout(alignment: .leading, spacing: 10))
        layout {
          TextField("답", text: answer, prompt: Text("답을 적어 주세요"), axis: .vertical)
            .textFieldStyle(.plain)
            .lineLimit(1 ... (isLow || typeSize.isAccessibilitySize ? 2 : 6))
            .lineSpacing(3)
            .focused($isAnswering)
            .frame(minHeight: Device.hitSize)
            .fieldRoom { isAnswering = true }
            .disabled(!desk.canDecide)
            .padding(.bottom, 2)
          buttons.fixedSize(horizontal: isLow, vertical: false)
        }
      } else {
        buttons
      }
    }
    .floatingBar()
  }

  @ContentBuilder
  private var buttons: some View {
    if typeSize.isAccessibilitySize, !isLow {
      VStack(alignment: .leading, spacing: 12) {
        approve
        giveBack
      }
    } else {
      HStack(spacing: 8) {
        giveBack
        Spacer(minLength: 0)
        approve.layoutPriority(1)
      }
    }
  }

  private var giveBack: some View {
    Button { desk.isGivingBack = true } label: {
      KeyLabel(title: decision.kind.givingBack, keys: "⌘⌫", isBusy: isGivingBack)
    }
    .buttonStyle(.touch(.plain))
    .disabled(!desk.canDecide)
    .popover(isPresented: $desk.isGivingBack, arrowEdge: .top) {
      GiveBackForm(kind: decision.kind, reason: reason) { Task { await desk.giveBack() } }
    }
  }

  private var approve: some View {
    Button { Task { await desk.approve() } } label: {
      KeyLabel(
        title: decision.kind.approval,
        keys: "⌘↩",
        isBusy: sending != nil && !isGivingBack,
      )
    }
    .mainButton()
    .buttonBorderShape(.capsule)
    .disabled(!desk.canApprove)
  }
}
