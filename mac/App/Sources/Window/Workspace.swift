import Observation
import PDDApi

/// 창 하나에서 어느 화면을 보고 있는지와, 화면마다 보던 것을 들고 있어요.
@MainActor
@Observable
final class Workspace {
  let live: Live
  let desk: DecisionDesk
  let map: MapDesk
  var page: Page = .decisions
  var showsCommands = false

  init(server: Server) {
    live = Live(server: server)
    desk = DecisionDesk(queue: DecisionQueue(server: server))
    map = MapDesk(server: server)
  }

  /// 메뉴와 단축키가 시킬 결정이에요. 결정이 보이지 않는 화면에서는 없어요.
  var visibleDesk: DecisionDesk? {
    page == .decisions ? desk : nil
  }

  func show(_ decision: Decision) {
    page = .decisions
    desk.show(decision)
  }

  func show(_ feature: Feature) {
    page = .map
    map.pick(.node(feature.id))
  }
}
