import Foundation
import PDDApi

/// 명령 메뉴에서 고를 수 있는 것이에요.
enum DeskCommand: Identifiable, Equatable {
  case approve
  case giveBack
  case properties
  case settings
  case page(Page)
  case open(Decision)
  case feature(Feature)

  var id: String {
    switch self {
    case .approve: "approve"
    case .giveBack: "giveBack"
    case .properties: "properties"
    case .settings: "settings"
    case .page(let page): "page \(page)"
    case .open(let decision): decision.id
    case .feature(let feature): "feature \(feature.id)"
    }
  }

  var title: String {
    switch self {
    case .approve: "이대로 확정하기"
    case .giveBack: "돌려보내기"
    case .properties: "속성 보이기 또는 가리기"
    case .settings: "서버 설정"
    case .page(let page): page.title
    case .open(let decision): decision.label
    case .feature(let feature): feature.label
    }
  }

  /// 앞에 놓을 그림이에요. 결정과 기능은 그림 대신 상태를 보여 줘요.
  var symbol: String? {
    switch self {
    case .approve: "checkmark"
    case .giveBack: "arrow.uturn.backward"
    case .properties: "sidebar.trailing"
    case .settings: "gearshape"
    case .page(let page): page.symbol
    case .open,
         .feature: nil
    }
  }

  var shortcut: String? {
    switch self {
    case .approve: "⌘↩"
    case .giveBack: "⌘⌫"
    case .properties: "⌥⌘I"
    case .settings: "⌘,"
    case .page(.decisions): "⌘1"
    case .page(.map): "⌘2"
    case .open,
         .feature: nil
    }
  }
}

extension Workspace {
  /// 지금 할 수 있는 명령과 결정, 기능 가운데 적은 말이 들어 있는 것이에요.
  func commands(matching text: String) -> [DeskCommand] {
    var all = [DeskCommand]()
    if let visibleDesk {
      all += visibleDesk.canApprove ? [.approve] : []
      all += visibleDesk.canDecide ? [.giveBack] : []
      all.append(.properties)
    }
    all += Page.allCases.filter { $0 != page }.map(DeskCommand.page) + [.settings]
    all += (desk.queue.decisions ?? []).map(DeskCommand.open)
    all += (map.map?.features ?? []).map(DeskCommand.feature)
    return text.isBlank ? all : all.filter { $0.mentions(text) }
  }
}

extension DeskCommand {
  fileprivate func mentions(_ text: String) -> Bool {
    if
      case .open(let decision) = self,
      let question = decision.ask?.question,
      question.localizedStandardContains(text)
    {
      return true
    }
    return title.localizedStandardContains(text)
  }
}
