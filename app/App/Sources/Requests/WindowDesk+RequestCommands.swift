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
    let prd = desk.prd(of: request.id)
    let errand = desk.errand(on: request.id)
    return buildCommands(on: request) + [
      command(request, .rewrite, "PRD 다시 정리하기", "arrow.clockwise") {
        desk.section = .prd
        Task { await prd.rewrite() }
      },
      desk.isEditing(request.id)
        ? nil
        : command(request, .edit, "PRD 수정하기", "pencil", shortcut: "E") {
          desk.section = .prd
          prd.edit()
        },
      command(request, .join, "참여하기", "plus") {
        Task { await errand.join(request, of: self.project, in: self) }
      },
      command(request, .leave, "참여 그만하기", "minus") {
        Task { await errand.leave(request, of: self.project, in: self) }
      },
      command(request, .remove, "PRD 지우기", "trash") { desk.removing = request.id },
    ].compactMap(\.self)
  }

  /// 만들고 합쳐서 배포하는 일이에요.
  private func buildCommands(on request: Request) -> [PaletteCommand] {
    let build = project.requestDesk.build(of: request.id)
    return [
      command(request, .build, request.buildTitle, "hammer", shortcut: "⌘B") {
        Task { await build.start() }
      },
      command(request, .merge, "main에 합치기", "arrow.triangle.merge", shortcut: "⇧⌘M") {
        build.isConfirming = true
      },
      command(request, .cancel, request.cancelTitle, "stop", shortcut: "⌘.") {
        Task { await build.cancel() }
      },
      command(request, .release, "배포", Page.release.symbol) {
        Task { await build.press() }
      },
      command(request, .withdraw, "배포에서 빼기", "tray.and.arrow.up") {
        Task { await build.withdraw() }
      },
    ].compactMap(\.self)
  }

  /// 서버가 지금 받지 않는 일이면 없어요.
  private func command(
    _ request: Request,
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
