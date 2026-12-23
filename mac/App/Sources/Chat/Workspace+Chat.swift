extension Workspace {
  /// 대화를 펼치면 바로 적을 수 있게 해요.
  func toggleChat(of requestId: String, in panel: SidePanel) {
    panel.toggle(.chat)
    chat(of: requestId).wantsFocus = panel.isShowing(.chat)
  }
}
