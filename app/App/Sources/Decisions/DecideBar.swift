import PDDApi
import SwiftUI

/// 확정하거나 답을 정해요. 까닭을 적어 AI에게 돌려보낼 수도 있어요.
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
      if desk.current?.id != decision.id {
        Text("PRD가 바뀌고 있어요. 다 정하면 다시 올라와요.").foregroundStyle(.secondary)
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
          TextField("정할 답", text: answer, prompt: Text("정할 답을 적어요"), axis: .vertical)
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
      KeyLabel(title: "돌려보내기", keys: "⌘⌫", isBusy: isGivingBack)
    }
    .buttonStyle(.touch(.plain))
    .disabled(!desk.canDecide)
    .popover(isPresented: $desk.isGivingBack, arrowEdge: .top) {
      GiveBackForm(kind: decision.kind) { reason in
        Task { await desk.giveBack(reason) }
      }
    }
  }

  private var approve: some View {
    Button { Task { await desk.approve() } } label: {
      KeyLabel(
        title: decision.ask == nil ? "확정하기" : "이대로 정하기",
        keys: "⌘↩",
        isBusy: sending != nil && !isGivingBack,
      )
    }
    .mainButton()
    .buttonBorderShape(.capsule)
    .disabled(!desk.canApprove)
  }
}
