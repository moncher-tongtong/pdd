import PDDApi

extension WindowDesk {
  var requestCommands: [PaletteCommand] {
    let requests = (project.requests.value ?? []).flatMap(\.requests)
    let open = requests.map { request in
      PaletteCommand(
        id: "request \(request.id)",
        section: request.phase.value1 == .merged ? .closedRequests : .requests,
        title: request.label,
        detail: request.phaseLabel,
        glyph: .status(StatusGlyph(request.phase.value1, label: request.phaseLabel)),
      ) { self.open(request.id, on: .requests) }
    }
    guard page == .requests, let request = requests.first(where: { $0.id == trail.current.item })
    else { return open }
    return actionCommands(on: request) + viewCommands(of: request) + open
  }

  /// 연 요청에 지금 할 수 있는 일이에요. 되돌릴 수 없는 일은 화면의 버튼처럼 먼저 물어요.
  private func actionCommands(on request: Request) -> [PaletteCommand] {
    let desk = project.requestDesk
    let build = desk.build(of: request.id)
    let prd = desk.prd(of: request.id)
    let errand = desk.errand(on: request.id)
    func command(
      _ action: RequestAction,
      _ title: String,
      _ symbol: String,
      shortcut: String? = nil,
      run: @escaping @MainActor () -> Void,
    ) -> PaletteCommand? {
      guard request.allows(action) else { return nil }
      return PaletteCommand(
        id: action.rawValue,
        section: .now,
        title: title,
        glyph: .symbol(symbol),
        shortcut: shortcut,
        run: run,
      )
    }
    return [
      command(.build, request.buildTitle, "hammer", shortcut: "⌘B") {
        Task { await build.start() }
      },
      command(.merge, "main에 합치기", "arrow.triangle.merge", shortcut: "⇧⌘M") {
        build.isConfirming = true
      },
      command(.cancel, request.cancelTitle, "stop", shortcut: "⌘.") {
        Task { await build.cancel() }
      },
      command(.rewrite, "PRD 다시 정리하기", "arrow.clockwise") {
        desk.section = .prd
        Task { await prd.rewrite() }
      },
      desk.isEditing(request.id)
        ? nil
        : command(.edit, "PRD 수정하기", "pencil", shortcut: "E") {
          desk.section = .prd
          prd.edit()
        },
      command(.join, "참여하기", "plus") {
        Task { await errand.join(request, of: self.project, in: self) }
      },
      command(.leave, "참여 그만하기", "minus") {
        Task { await errand.leave(request, of: self.project, in: self) }
      },
      command(.remove, "PRD 지우기", "trash") { desk.removing = request.id },
    ].compactMap(\.self)
  }

  private func viewCommands(of request: Request) -> [PaletteCommand] {
    let desk = project.requestDesk
    let sections = RequestDesk.Section.allCases.filter { $0 != desk.section }.map { section in
      PaletteCommand(
        id: "show \(section)",
        section: .now,
        title: "\(section.label) 보기",
        glyph: .symbol(section.symbol),
        shortcut: "⌥⌘\(section.number)",
      ) { desk.section = section }
    }
    guard !desk.panel.isShowing(.chat) else { return sections }
    let chat = PaletteCommand(
      id: "chat",
      section: .now,
      title: "AI와 이야기하기",
      glyph: .symbol("bubble.left.and.text.bubble.right"),
      shortcut: SidePanel.Kind.chat.keys,
      run: toggleChat,
    )
    return sections + [chat]
  }
}
