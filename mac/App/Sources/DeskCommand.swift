import Foundation
import PDDApi

/// 명령 메뉴에서 고를 수 있는 것이에요.
enum DeskCommand: Identifiable, Equatable {
  case approve
  case giveBack
  case properties
  case settings
  case open(Decision)

  var id: String {
    switch self {
    case .approve: "approve"
    case .giveBack: "giveBack"
    case .properties: "properties"
    case .settings: "settings"
    case .open(let decision): decision.id
    }
  }

  var title: String {
    switch self {
    case .approve: "이대로 확정하기"
    case .giveBack: "돌려보내기"
    case .properties: "속성 보이기 또는 가리기"
    case .settings: "서버 설정"
    case .open(let decision): decision.label
    }
  }

  /// 앞에 놓을 그림이에요. 결정은 그림 대신 상태를 보여 줘요.
  var symbol: String? {
    switch self {
    case .approve: "checkmark"
    case .giveBack: "arrow.uturn.backward"
    case .properties: "sidebar.trailing"
    case .settings: "gearshape"
    case .open: nil
    }
  }

  var shortcut: String? {
    switch self {
    case .approve: "⌘↩"
    case .giveBack: "⌘⌫"
    case .properties: "⌥⌘I"
    case .settings: "⌘,"
    case .open: nil
    }
  }
}

extension DecisionDesk {
  /// 지금 할 수 있는 명령과 결정 가운데 적은 말이 들어 있는 것이에요.
  func commands(matching text: String) -> [DeskCommand] {
    let actions: [DeskCommand] = (canApprove ? [.approve] : []) + (canDecide ? [.giveBack] : [])
    let all = actions + [.properties, .settings] + (queue.decisions ?? []).map(DeskCommand.open)
    return text.isBlank
      ? all
      : all.filter { command in
        if
          case .open(let decision) = command,
          let question = decision.ask?.question,
          question.localizedStandardContains(text)
        {
          return true
        }
        return command.title.localizedStandardContains(text)
      }
  }
}
