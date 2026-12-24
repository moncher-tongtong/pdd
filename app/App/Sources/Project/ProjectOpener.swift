import SwiftUI

extension EnvironmentValues {
  /// 이 창이 보는 자리예요. 아직 고르지 않았으면 비어 있어요.
  @Entry var openedPlace: Binding<WindowPlace?> = .constant(nil)
}

/// 다른 프로젝트를 열어요. 창이 보던 워크스페이스의 프로젝트면 그 창에서 가고, 아니면 창을 여럿 띄울 수 있을 때는 새 창에서, 없을 때는 보던 창에서 열어요. 자리를 주지 않으면 고르게 해요.
@MainActor
struct ProjectOpener: DynamicProperty {
  @Environment(\.openedPlace) private var opened
  @Environment(\.openWindow) private var openWindow
  @Environment(\.supportsMultipleWindows) private var supportsMultipleWindows

  /// 보던 창에서 열어요. 메뉴 막대로 새 창을 열 수도 없어서 화면에 나갈 길을 둬야 해요.
  var replacesWindow: Bool {
    !supportsMultipleWindows
  }

  /// 이 서버의 프로젝트를 열어요.
  func callAsFunction(_ project: String, from window: WindowDesk) {
    if let server = opened.wrappedValue?.server {
      self(WindowPlace(server: server, project: project), from: window)
    }
  }

  /// 이 서버에서 들어간 프로젝트가 없는 워크스페이스를 열어요.
  func callAsFunction(workspace: String) {
    if let server = opened.wrappedValue?.server {
      self(WindowPlace(server: server, workspace: workspace))
    }
  }

  func callAsFunction(_ place: WindowPlace, from window: WindowDesk) {
    if
      let project = place.project,
      place.server == opened.wrappedValue?.server,
      window.holds(project)
    {
      window.choose(project: project)
    } else {
      self(place)
    }
  }

  func callAsFunction(_ place: WindowPlace?) {
    if replacesWindow {
      opened.wrappedValue = place
    } else if let place {
      openWindow(value: place)
    } else {
      openWindow(id: PDDApp.projectWindow)
    }
  }
}
