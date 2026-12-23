import PDDApi

/// 올리거나 고치려고 적은 글이에요.
struct Draft: Equatable {
  var label = ""
  var body = ""
  var figma = ""
  var place: MapPlace?

  var isReady: Bool {
    !label.isBlank && !body.isBlank
  }

  var isBlank: Bool {
    label.isBlank && body.isBlank && figma.isBlank
  }
}

extension Draft {
  init(_ idea: Idea) {
    self.init(label: idea.label, body: idea.body, figma: idea.figma ?? "")
  }
}
