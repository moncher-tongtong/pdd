import Observation

/// 창 하나에서 어느 결정을 보고 있고 무엇을 적고 있는지를 들고 있어요.
@MainActor
@Observable
final class DecisionDesk {
  enum Tab: CaseIterable {
    case mine
    case others
    case closed
  }

  let queue: DecisionQueue
  private(set) var tab: Tab = .mine
  private(set) var selection: Decision.ID?
  let panel: SidePanel = .init()
  var isGivingBack = false
  /// 보내고 나서 다음 결정으로 막 넘어왔어요. 두 번 누른 ⌘↩가 읽지 않은 결정까지 보내지 않게 잠깐 막아요.
  private var isArriving = false
  private var drafts: [Decision.ID: String] = [:]
  /// 돌려보내려고 적은 까닭이에요. 보내지 못했으면 창을 다시 열었을 때 그대로 있어요.
  var reasons: [Decision.ID: String] = [:]
  @ObservationIgnored private let toaster: Toaster

  init(queue: DecisionQueue, toaster: Toaster) {
    self.queue = queue
    self.toaster = toaster
  }

  var shown: [Decision] {
    decisions(in: tab)
  }

  var current: Decision? {
    selection.flatMap(queue.decision)
  }

  /// 지금 고른 것이 목록의 몇 번째인지예요.
  var position: Int? {
    shown.firstIndex { $0.id == selection }
  }

  /// 고른 결정을 지금 내가 보낼 수 있는지예요. 목록에 있는 것만 보고 보내지 않게, 하나를 따로 받을 때까지 기다려요.
  var canDecide: Bool {
    guard
      let current,
      queue.feed(of: current.id).value != nil,
      queue.sending == nil,
      !isArriving
    else { return false }
    return current.state == .waiting && current.blocked == nil
  }

  var canApprove: Bool {
    guard canDecide, let current else { return false }
    return current.ask == nil || !answer(to: current).isBlank
  }

  func decisions(in tab: Tab) -> [Decision] {
    guard let list = queue.list.value else { return [] }
    return switch tab {
    case .mine: list.mine
    case .others: list.others
    case .closed: list.closed
    }
  }

  func answer(to decision: Decision) -> String {
    drafts[decision.id] ?? decision.proposed ?? ""
  }

  func write(_ answer: String, to id: Decision.ID) {
    drafts[id] = answer
  }

  func open(_ tab: Tab) {
    self.tab = tab
    select(shown.first?.id)
  }

  /// 결정이 들어 있는 묶음을 열고 그 결정을 골라요.
  func show(_ id: Decision.ID) {
    select(id)
    if let tab = Tab.allCases.first(where: { decisions(in: $0).contains { $0.id == selection } }) {
      self.tab = tab
    }
  }

  /// 서버가 거둔 결정이면 새로 올라온 것을 골라요.
  func select(_ id: Decision.ID?) {
    selection = id.map(queue.latest)
    isGivingBack = false
  }

  /// 더 볼 수 없는 프로젝트의 결정을 잊어요. 고른 것이었으면 남은 것 가운데 맨 위의 것을 골라요.
  func forget(_ projects: Set<String>) {
    queue.forget(projects)
    if let selection, projects.contains(selection.project) {
      select(shown.first?.id)
    }
  }

  /// 고른 것이 서버가 준 것과 맞게 해요. 서버가 거둔 결정이면 새로 올라온 것으로 이어 보고, 고른 것이 없거나 지워졌으면 맨 위의 것을 골라요.
  func settle() {
    if let current {
      if current.id != selection {
        queue.feed(of: current.id).replace(with: current)
        show(current.id)
      }
    } else if selection.map({ queue.feed(of: $0).value != nil }) ?? true {
      select(shown.first?.id)
    }
  }

  func move(by offset: Int) {
    guard let position else { return select(shown.first?.id) }
    let next = position + offset
    if shown.indices.contains(next) {
      select(shown[next].id)
    }
  }

  func approve() async {
    guard canApprove, let current else { return }
    await send(current.ask == nil ? .approve : .answer(answer(to: current)), to: current)
  }

  func giveBack() async {
    guard canDecide, let current, let reason = reasons[current.id] else { return }
    isGivingBack = false
    await send(.giveBack(reason: reason), to: current)
  }

  /// 보낸 결정이 목록에서 빠지면 그 자리에 온 다음 결정으로 넘어가요.
  private func send(_ ballot: Ballot, to decision: Decision) async {
    let place = position
    await queue.send(ballot, to: decision.id)
    guard queue.refusal == nil else { return }
    drafts[decision.id] = nil
    reasons[decision.id] = nil
    if case .giveBack = ballot, decision.ask != nil {
      // 돌려보낸 물음은 AI와 이야기하며 정해서, 넘어가지 않고 그 대화를 이어 봐요.
      return panel.show(.chat)
    }
    toaster.show(
      ballot.done(on: decision.kind),
      detail: decision.label,
      at: Spot(page: .decisions, project: decision.id.project, item: decision.id.id),
    )
    guard let place, position == nil, selection == decision.id else { return }
    let next = shown.isEmpty ? nil : shown[min(place, shown.count - 1)].id
    // 돌려보낸 것이 마지막이었으면 남아서 AI가 고치는 것을 봐요.
    if case .giveBack = ballot, next == nil {
      return
    }
    select(next)
    isArriving = true
    try? await Task.sleep(for: .milliseconds(600))
    isArriving = false
  }
}
