import PDDApi

extension Workspace {
  var requestCommands: [PaletteCommand] {
    (requests.value ?? []).map { request in
      PaletteCommand(
        id: "request \(request.id)",
        section: request.phase.value1 == .merged ? .closedRequests : .requests,
        title: request.label,
        detail: request.phase.value1.label,
        glyph: .status(StatusGlyph(request.phase.value1)),
      ) { self.open(request.id, on: .requests) }
    }
  }
}
