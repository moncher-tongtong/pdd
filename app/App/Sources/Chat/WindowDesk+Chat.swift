extension WindowDesk {
  /// 읽고 있는 결정이에요. 탭 배치에서는 서버가 거두어도 치우지 않아요. 치우면 그 위에 펼친 대화까지 사라져요.
  var openedDecision: Decision? {
    desk.current ?? (arrangement == .tabs ? desk.lastRead : nil)
  }

  /// 연 것의 오른쪽 칸이에요. 목록이나 맵을 보고 있으면 없어요.
  var sidePanel: SidePanel? {
    switch page {
    case .decisions: openedDecision.map { _ in desk.panel }
    case .ideas: trail.current.item.map { _ in project.ideaDesk.panel }
    case .requests: openedRequestDesk?.panel
    case .features,
         .map,
         .settings: nil
    }
  }

  var openedRequestDesk: RequestDesk? {
    page == .requests && trail.current.item != nil ? project.requestDesk : nil
  }

  /// 연 PRD나 고른 결정의 요청이에요. 이 요청을 두고 AI와 이야기해요.
  var openedRequestId: String? {
    switch page {
    case .decisions: openedDecision?.requestId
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
    project.chat(of: openedRequestId).wantsFocus = sidePanel.isShowing(.chat)
  }
}
