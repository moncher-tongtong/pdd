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

  /// 방금 끝낸 결정이에요. 목록에서 사라진 뒤에도 무엇을 했는지 알려 줘요.
  struct Receipt: Equatable {
    let decision: Decision
    let ballot: Ballot
  }

  let queue: DecisionQueue
  private(set) var tab: Tab = .mine
  private(set) var selection: Decision.ID?
  private(set) var receipt: Receipt?
  var isGivingBack = false
  var showsProperties = true
  var showsCommands = false
  private var drafts: [Decision.ID: String] = [:]

  init(queue: DecisionQueue) {
    self.queue = queue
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
    guard let current, queue.sending == nil else { return false }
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
  func show(_ decision: Decision) {
    if
      let tab = Tab.allCases
        .first(where: { decisions(in: $0).contains { $0.id == decision.id } })
    {
      self.tab = tab
    }
    select(decision.id)
  }

  func select(_ id: Decision.ID?) {
    selection = id
    isGivingBack = false
  }

  /// 아직 고른 것이 없으면 맨 위의 것을 골라요. 이미 읽고 있는 것은 바꾸지 않아요.
  func selectFirstIfNeeded() {
    if current == nil {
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

  func giveBack(_ reason: String) async {
    guard canDecide, let current else { return }
    isGivingBack = false
    await send(.giveBack(reason: reason), to: current)
  }

  func dismissReceipt() {
    receipt = nil
  }

  /// 보낸 결정이 목록에서 빠지면 그 자리에 온 다음 결정으로 넘어가요.
  private func send(_ ballot: Ballot, to decision: Decision) async {
    let place = position
    await queue.send(ballot, to: decision.id)
    guard queue.refusal == nil else { return }
    receipt = Receipt(decision: decision, ballot: ballot)
    drafts[decision.id] = nil
    if let place, position == nil, selection == decision.id {
      select(shown.isEmpty ? nil : shown[min(place, shown.count - 1)].id)
    }
  }
}
