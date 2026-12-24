extension WindowDesk {
  /// 연 것의 오른쪽 칸이에요. 목록이나 맵을 보고 있으면 없어요.
  var sidePanel: SidePanel? {
    switch page {
    case .decisions: desk.current.map { _ in desk.panel }
    case .ideas: trail.current.item.map { _ in project.ideaDesk.panel }
    case .requests: openedRequestDesk?.panel
    case .release,
         .features,
         .map,
         .settings: nil
    }
  }

  var openedRequestDesk: RequestDesk? {
    page == .requests && trail.current.item != nil ? project.requestDesk : nil
  }

  /// 연 PRD나 고른 결정의 요청을 두고 AI와 나누는 대화예요. 결정은 지금의 프로젝트가 아닌 곳의 것일 수 있어요.
  var openedChat: ChatDesk? {
    switch page {
    case .decisions: desk.current.map { project($0.id.project).chat(of: $0.requestId) }
    case .requests: trail.current.item.map(project.chat)
    case .features,
         .ideas,
         .release,
         .map,
         .settings: nil
    }
  }

  /// 대화를 펼치면 바로 적을 수 있게 해요.
  func toggleChat() {
    guard let sidePanel, let openedChat else { return }
    sidePanel.toggle(.chat)
    openedChat.wantsFocus = sidePanel.isShowing(.chat)
  }
}
