extension Deriver {
  typealias Owned<Value> = (owner: String, value: Value)

  static let controls: Set<String> = ["Button"]
  static let settings = "Settings"

  func addScreens() {
    for name in order where isEntry(name) {
      addNode(name, "entry", name)
      let screens = members(of: name).flatMap(\.views).map(\.type).filter(isView)
      for screen in screens {
        addNode(screen, "screen", screen)
        addLink(name, screen, "navigate")
        for member in members(of: screen) {
          addTriggers(from: screen, member.lifecycle.map { (screen, $0) })
          for view in member.views {
            addElement(view, on: screen, among: screens)
          }
        }
      }
    }
  }

  private func isEntry(_ name: String) -> Bool {
    guard let type = types[name] else { return false }
    return type.inherits.contains("Widget")
      || type.attributes.contains("main") && type.inherits.contains("App")
  }

  private func addElement(_ view: Facts.ViewUse, on screen: String, among screens: [String]) {
    if Self.controls.contains(view.type) {
      let name = view.label.flatMap { $0.isEmpty ? nil : $0 } ?? view.type
      addElement(
        "\(screen)>\(view.type)(\(name))",
        name,
        on: screen,
        view,
        owning: [(screen, view)],
      )
    } else if isView(view.type), !screens.contains(view.type) {
      let anchor = "\(screen)>\(view.type)"
      addElement(anchor, view.type, on: screen, view, owning: controls(in: view.type))
      addTriggers(from: anchor, changes(in: view.type))
    }
  }

  private func addElement(
    _ anchor: String,
    _ name: String,
    on screen: String,
    _ view: Facts.ViewUse,
    owning owned: [Owned<Facts.ViewUse>],
  ) {
    addNode(anchor, "element", name, parent: screen)
    let seen = follow(screen, view.reads)
    let hits = Set(seen.compactMap { resolve($0.owner, $0.chain) })
    if let index = reads.firstIndex(where: { $0.anchor == anchor }) {
      reads[index].hits = hits
    } else {
      reads.append((anchor, hits))
    }
    flags[anchor, default: []].formUnion(cases(of: Structure.flagType, in: seen.map(\.chain)))
    for (owner, control) in owned {
      events[anchor, default: []].formUnion(cases(of: Structure.eventType, in: control.actions))
      triggers += calls(owner, control.actions)
        .map { Trigger(source: anchor, hit: $0, when: "누르면") }
      let read = follow(owner, control.reads).map(\.chain) + control.actions
      let opensSettings = read.contains { $0.contains("openSettingsURLString") }
      if control.actions.contains(["openURL"]), opensSettings {
        addNode(Self.settings, "external", Self.settings)
        addLink(anchor, Self.settings, "navigate", when: "누르면")
      }
    }
  }

  private func addTriggers(from source: String, _ changes: [Owned<Facts.Lifecycle>]) {
    for (owner, change) in changes {
      let when = "\(change.subject ?? "") 값이 바뀌면"
      triggers += calls(owner, change.uses).map { Trigger(source: source, hit: $0, when: when) }
    }
  }

  private func controls(in owner: String) -> [Owned<Facts.ViewUse>] {
    members(of: owner).flatMap(\.views).flatMap { view -> [Owned<Facts.ViewUse>] in
      if Self.controls.contains(view.type) {
        [(owner, view)]
      } else if isView(view.type), view.type != owner {
        controls(in: view.type)
      } else {
        []
      }
    }
  }

  private func changes(in owner: String) -> [Owned<Facts.Lifecycle>] {
    members(of: owner).flatMap { member in
      member.lifecycle.map { (owner, $0) }
        + member.views.filter { isView($0.type) && $0.type != owner }
        .flatMap { changes(in: $0.type) }
    }
  }
}
