/// 탭과 밀려 들어온 화면은 따로 들고 있지 않고 지나온 자리에서 나와요. 어디서 자리를 옮기든 탭과 화면이 함께 맞아요. 어느 탭이든 지금의 프로젝트를 보여 줘요.
extension WindowDesk {
  /// 고른 탭이에요. 다른 탭으로 가면 그 탭에서 마지막으로 보던 자리를 봐요.
  var tab: WindowTab {
    get { showsCommands ? .search : .page(lastTab) }
    set {
      switch newValue {
      case .search: showsCommands = true
      case .page(let page): go(to: spot(under: page))
      }
    }
  }

  /// 설정은 탭이 없어서 보던 탭 위에 시트로 띄우고, 닫으면 보던 자리로 돌아가요.
  var showsSettingsSheet: Bool {
    get { page == .settings }
    set {
      if !newValue, page == .settings {
        go(to: spot(under: lastTab))
      }
    }
  }

  /// 찾기나 설정을 열어도 그 아래에 남아 있는 탭이에요.
  var lastTab: Page {
    for case .page(let page) in trail.latest.lazy.map({ WindowTab($0.page) })
      where page != .settings
    {
      return page
    }
    return .decisions
  }

  /// 탭의 맨 아래에 깔린 화면이에요.
  func root(of tab: Page) -> Spot {
    let spot = spot(under: tab)
    return spot.isPushed ? Spot(page: spot.page, project: current) : spot
  }

  /// 탭 위로 밀려 들어온 화면이에요.
  func path(in tab: Page) -> [Spot] {
    let spot = spot(under: tab)
    return spot.isPushed ? [spot] : []
  }

  /// 뒤로 밀어 나오면 그 탭의 목록으로 돌아가요.
  func pop(to path: [Spot], in tab: Page) {
    if path.isEmpty, trail.current.isPushed, WindowTab(page) == .page(tab) {
      go(to: page)
    }
  }

  /// 그 프로젝트의 자리 가운데 이 탭에서 마지막으로 보던 자리예요. 결정할 일은 모든 프로젝트의 것을 모아서, 연 결정이 어느 프로젝트의 것이든 봐요.
  func spot(under tab: Page, in project: String) -> Spot {
    trail.latest.first {
      WindowTab($0.page) == .page(tab)
        && (tab == .decisions || ($0.project ?? project) == project)
    } ?? Spot(page: tab, project: project)
  }

  private func spot(under tab: Page) -> Spot {
    spot(under: tab, in: current)
  }
}
