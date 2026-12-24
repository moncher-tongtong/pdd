import SwiftUI

extension EnvironmentValues {
  /// 이 창이 보는 자리예요. 아직 고르지 않았으면 비어 있어요.
  @Entry var openedPlace: Binding<WindowPlace?> = .constant(nil)
}

/// 다른 프로젝트를 열어요. 창이 보던 워크스페이스의 프로젝트면 그 창에서 가고, 아니면 창을 여럿 띄울 수 있을 때는 새 창에서, 없을 때는 보던 창에서 열어요.
@MainActor
struct ProjectOpener: DynamicProperty {
  @Environment(\.openedPlace) private var opened
  @Environment(\.openWindow) private var openWindow
  @Environment(\.supportsMultipleWindows) private var supportsMultipleWindows

  func callAsFunction(_ project: String, from window: WindowDesk) {
    if window.holds(project) {
      window.choose(project: project)
    } else {
      self(WindowPlace(project: project))
    }
  }

  func callAsFunction(_ place: WindowPlace) {
    if supportsMultipleWindows {
      openWindow(value: place)
    } else {
      opened.wrappedValue = place
    }
  }
}
