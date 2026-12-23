import PDDApi

extension Workspace {
  var ideaCommands: [PaletteCommand] {
    (ideas.value ?? []).map { idea in
      PaletteCommand(
        id: "idea \(idea.id)",
        section: .ideas,
        title: idea.label,
        detail: idea.stage.value1.label,
        glyph: .status(StatusGlyph(idea.stage.value1)),
      ) { self.open(idea.id, on: .ideas) }
    }
  }
}
