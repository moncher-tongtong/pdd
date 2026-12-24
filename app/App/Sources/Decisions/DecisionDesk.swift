import Foundation
import Observation
import PDDApi

/// 창 하나에서 무엇을 보고 있고 무엇을 적고 있는지를 들고 있어요.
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
  /// 마지막으로 읽은 결정이에요. 서버가 거두어 목록에서 빠져도 남아요.
  private(set) var lastRead: Decision?
  let panel: SidePanel = .init()
  var isGivingBack = false
  /// 보내고 나서 다음 결정으로 막 넘어왔어요. 두 번 누른 ⌘↩가 읽지 않은 결정까지 보내지 않게 잠깐 막아요.
  private var isArriving = false
  private var drafts: [Decision.ID: String] = [:]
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

  /// 고른 결정을 지금 내가 보낼 수 있는지예요.
  var canDecide: Bool {
    guard let current, queue.sending == nil, !isArriving else { return false }
    return current.state == .waiting && current.blocked == nil
  }

  var canApprove: Bool {
    guard canDecide, let current else { return false }
    return current.ask == nil || !answer(to: current).isBlank
  }

  func decisions(in tab: Tab) -> [Decision] {
    (queue.decisions ?? []).filter { decision in
      switch tab {
      case .mine: decision.mine
      case .others: decision.state == .waiting && !decision.mine
      case .closed: decision.state != .waiting
      }
    }
  }

  func answer(to decision: Decision) -> String {
    drafts[decision.id] ?? decision.proposedAnswer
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
    if let tab = Tab.allCases.first(where: { decisions(in: $0).contains { $0.id == id } }) {
      self.tab = tab
    }
    select(id)
  }

  func select(_ id: Decision.ID?) {
    selection = id
    lastRead = current
    isGivingBack = false
  }

  /// 아직 고른 것이 없으면 맨 위의 것을 골라요. 이미 읽고 있는 것은 바꾸지 않아요.
  func selectFirstIfNeeded() {
    if current == nil {
      select(shown.first?.id)
    }
  }

  /// 이야기하다 PRD가 바뀌면 서버가 결정을 거두고, 다 정하면 새로 올려요. 새로 올라온 것이 있으면 그것으로 이어 봐요.
  func followRenewal() {
    if
      current == nil,
      let lastRead,
      let renewed = queue.decisions?.first(where: {
        $0.requestId == lastRead.requestId && $0.state == .waiting
      })
    {
      show(renewed.id)
    }
    lastRead = current ?? lastRead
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

  func giveBack(_ reason: String) async {
    guard canDecide, let current else { return }
    isGivingBack = false
    await send(.giveBack(reason: reason), to: current)
  }

  /// 보낸 결정이 목록에서 빠지면 그 자리에 온 다음 결정으로 넘어가요.
  private func send(_ ballot: Ballot, to decision: Decision) async {
    let place = position
    await queue.send(ballot, to: decision.id)
    guard queue.refusal == nil else { return }
    drafts[decision.id] = nil
    if case .giveBack = ballot, decision.ask != nil {
      // 돌려보낸 물음은 AI와 이야기하며 정해서, 넘어가지 않고 그 대화를 이어 봐요.
      return panel.show(.chat)
    }
    toaster.show(
      ballot.done,
      detail: decision.label,
      at: Spot(page: .decisions, project: queue.project, item: decision.id),
    )
    guard let place, position == nil, selection == decision.id else { return }
    let next = shown.isEmpty ? nil : shown[min(place, shown.count - 1)].id
    // 돌려보낸 PRD가 마지막이었으면 남아서 AI가 고치는 것을 봐요.
    if case .giveBack = ballot, next == nil {
      return
    }
    select(next)
    isArriving = true
    try? await Task.sleep(for: .milliseconds(600))
    isArriving = false
  }
}
