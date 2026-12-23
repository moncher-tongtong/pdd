extension Workspace {
  /// 연 것의 오른쪽 칸이에요. 목록이나 맵을 보고 있으면 없어요.
  var sidePanel: SidePanel? {
    switch page {
    case .decisions: desk.current.map { _ in desk.panel }
    case .ideas: trail.current.item.map { _ in ideaDesk.panel }
    case .requests: openedRequestDesk?.panel
    case .features,
         .map,
         .settings: nil
    }
  }

  var openedRequestDesk: RequestDesk? {
    page == .requests && trail.current.item != nil ? requestDesk : nil
  }

  /// 연 PRD나 고른 결정의 요청이에요. 이 요청을 두고 AI와 이야기해요.
  var openedRequestId: String? {
    switch page {
    case .decisions: desk.current?.requestId
    case .requests: trail.current.item
    case .features,
         .ideas,
         .map,
         .settings: nil
    }
  }

  /// 대화를 펼치면 바로 적을 수 있게 해요.
  func toggleChat() {
    guard let sidePanel, let openedRequestId else { return }
    sidePanel.toggle(.chat)
    chat(of: openedRequestId).wantsFocus = sidePanel.isShowing(.chat)
  }
}
