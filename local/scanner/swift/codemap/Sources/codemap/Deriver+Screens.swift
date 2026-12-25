extension Deriver {
  /// 화면이나 요소에 놓인 뷰와 그 자리를 감싼 플래그예요.
  struct Place {
    let view: String
    var gates: Set<String> = []
  }

  typealias Placed<Value> = (place: Place, value: Value)

  static let controls: Set<String> = ["Button"]
  static let settings = "Settings"

  func addScreens() {
    let entries = order.filter(isEntry).map { entry in
      (name: entry, screens: members(of: entry).flatMap(\.views).map(\.type).filter(isView))
    }
    // 앱이 처음 여는 화면은 다른 화면이 시트로 띄우기도 해도 화면이라 먼저 넣어요.
    for entry in entries {
      addNode(entry.name, "entry", entry.name)
      for screen in entry.screens {
        addNode(screen, "screen", screen)
        addLink(entry.name, screen, "navigate")
      }
    }
    for entry in entries {
      for screen in entry.screens {
        fill(screen, among: entry.screens)
      }
    }
  }

  private func fill(_ screen: String, among screens: [String]) {
    if !filled.insert(screen).inserted {
      return
    }
    let place = Place(view: screen)
    addTriggers(from: screen, in: [place])
    for (place, member) in members(in: place) {
      for view in member.views {
        addElement(view, on: screen, in: place, among: screens)
      }
    }
  }

  private func open(
    _ view: Facts.ViewUse,
    as kind: String,
    in place: Place,
    from source: String,
    among screens: [String],
  ) {
    addNode(view.type, kind, view.type)
    addLink(source, view.type, "navigate", gates: gates(place, view.gates))
    fill(view.type, among: screens)
  }

  private func isProperty(_ hit: Hit) -> Bool {
    types[hit.type]?.properties.contains { $0.name == hit.member } == true
  }

  func isEntry(_ name: String) -> Bool {
    guard let type = types[name] else { return false }
    return type.inherits.contains("Widget")
      || type.attributes.contains("main") && type.inherits.contains("App")
  }

  private func addElement(
    _ view: Facts.ViewUse,
    on screen: String,
    in place: Place,
    among screens: [String],
  ) {
    if Self.controls.contains(view.type) {
      let name = view.label.flatMap { $0.isEmpty ? nil : $0 } ?? view.type
      let anchor = "\(screen)>\(view.type)(\(name))"
      addElement(anchor, name, in: place, view, holding: [(place, view)])
    } else if isView(view.type), let kind = view.opensAs {
      open(view, as: kind, in: place, from: screen, among: screens)
    } else if isView(view.type), !screens.contains(view.type) {
      let anchor = "\(screen)>\(view.type)"
      let places = places(in: Place(view: view.type))
      let views = places.flatMap(members).flatMap { place, member in
        member.views.map { (place, $0) }
      }
      let controls = views.filter { Self.controls.contains($0.1.type) }
      addElement(anchor, view.type, in: place, view, holding: controls)
      addTriggers(from: anchor, in: places)
      for (place, opened) in views where isView(opened.type) {
        if let kind = opened.opensAs {
          // 서버는 화면과 그 안의 요소를 링크로 잇지 않아요.
          let source = opened.type == screen ? screen : anchor
          open(opened, as: kind, in: place, from: source, among: screens)
        }
      }
    }
  }

  private func addElement(
    _ anchor: String,
    _ name: String,
    in place: Place,
    _ view: Facts.ViewUse,
    holding controls: [Placed<Facts.ViewUse>],
  ) {
    addNode(anchor, "element", name, parent: place.view)
    let hits = Set(follow(place.view, view.reads).compactMap { resolve($0.owner, $0.chain) })
    if let index = reads.firstIndex(where: { $0.anchor == anchor }) {
      reads[index].hits = hits
    } else {
      reads.append((anchor, hits))
    }
    let own = gates(place, view.gates)
    flags[anchor] = flags[anchor]?.intersection(own) ?? own
    for (place, control) in controls {
      events[anchor, default: []].formUnion(cases(of: Structure.eventType, in: control.actions))
      let gates = gates(place, control.gates)
      addTriggers(from: anchor, place, control.actions, when: "누르면", gates: gates)
      let read = follow(place.view, control.reads).map(\.chain) + control.actions
      let opensSettings = read.contains { $0.contains("openSettingsURLString") }
      if control.actions.contains(["openURL"]), opensSettings, !isView(Self.settings) {
        addNode(Self.settings, "external", Self.settings)
        addLink(anchor, Self.settings, "navigate", when: "누르면")
      }
    }
  }

  private func addTriggers(from source: String, in places: [Place]) {
    followed.formUnion(places.map(\.view))
    for (place, member) in places.flatMap(members) {
      for change in member.lifecycle {
        let gates = gates(place, change.gates)
        addTriggers(from: source, place, change.uses, when: change.when, gates: gates)
      }
      for reference in member.references {
        let gates = gates(place, reference.gates)
        viewCalls += calls(place.view, [reference.chain])
          .filter { !isProperty($0) }
          .map { ViewCall(source: source, hit: $0, gates: gates) }
      }
    }
  }

  private func addTriggers(
    from source: String,
    _ place: Place,
    _ chains: [[String]],
    when: String,
    gates: Set<String>,
  ) {
    triggers += calls(place.view, chains)
      .filter { !isProperty($0) }
      .map { Trigger(source: source, hit: $0, when: when, gates: gates) }
  }

  func gates(_ place: Place, _ conditions: [[String]]) -> Set<String> {
    place.gates.union(cases(of: Structure.flagType, in: required(place.view, conditions)))
  }

  /// 이 뷰와 그 안에 바로 놓은 이 저장소의 뷰예요. 따로 띄우는 뷰는 그 뷰가 화면이라 빼요.
  private func places(in place: Place, under holders: Set<String> = []) -> [Place] {
    let holders = holders.union([place.view])
    return [place] + members(in: place).flatMap { place, member in
      member.views
        .filter { isView($0.type) && !holders.contains($0.type) && $0.opensAs == nil }
        .flatMap { view in
          places(in: Place(view: view.type, gates: gates(place, view.gates)), under: holders)
        }
    }
  }
}
