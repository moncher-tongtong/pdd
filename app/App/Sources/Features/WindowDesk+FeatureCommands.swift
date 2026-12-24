import PDDApi

extension WindowDesk {
  var featureCommands: [PaletteCommand] {
    (project.map.map?.roster ?? []).flatMap { group in
      group.features.map { feature in
        PaletteCommand(
          id: "feature \(feature.id)",
          section: .features,
          title: feature.label,
          detail: feature.product.label,
          glyph: .rule(group.state.value1),
        ) { self.open(feature.id, on: .map) }
      }
    }
  }
}
