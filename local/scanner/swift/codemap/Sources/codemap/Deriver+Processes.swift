extension Deriver {
  static let outsideData = ["PHPhotoLibrary": "Photos", "PHAssetCreationRequest": "Photos"]

  func addProcesses() {
    var processes = [Hit]()
    for trigger in triggers where !processes.contains(trigger.hit) {
      processes.append(trigger.hit)
    }
    for trigger in triggers {
      addNode(trigger.hit.anchor, "process", trigger.hit.anchor)
      addLink(
        trigger.source,
        trigger.hit.anchor,
        "trigger",
        when: trigger.when,
        gates: trigger.gates,
      )
    }
    for call in viewCalls {
      let met = processes.contains(call.hit)
        ? [call.hit]
        : reach(from: call.hit, among: processes).met
      for process in met {
        ways.add(call.source, process.anchor, gates: call.gates)
      }
    }
    var reached = Set(viewCalls.flatMap { reach(from: $0.hit, among: processes).hits })
    for start in processes {
      let (hits, members, met) = reach(from: start, among: processes)
      reached.formUnion(hits)
      for process in met {
        addLink(start.anchor, process.anchor, "trigger")
      }
      let written = Set(members.flatMap { item in
        item.value.writes.compactMap { resolve(item.owner, $0) }
          + item.value.uses.compactMap { changedState(item.owner, $0) }
      })
      let uses = members.flatMap(\.value.uses)
      flags[start.anchor, default: []].formUnion(cases(of: Structure.flagType, in: uses))
      events[start.anchor, default: []].formUnion(cases(of: Structure.eventType, in: uses))
      for (anchor, hits) in reads {
        for property in written.intersection(hits).sorted() {
          addLink(start.anchor, anchor, "trigger", when: "\(property.member) 값이 바뀌면")
        }
      }
      for outside in uses.compactMap({ Self.outsideData[$0[0]] }) where !isView(outside) {
        addNode(outside, "external", outside)
        addLink(start.anchor, outside, "data")
      }
    }
    addUnfollowedWays(reached: reached)
  }

  /// 메서드가 부르는 메서드를 따라가 닿는 본문을 모아요. 다른 처리를 만나면 멈추고 그 처리만 따로 모아요.
  private func reach(
    from start: Hit,
    among processes: [Hit],
  ) -> (hits: [Hit], members: [(owner: String, value: Facts.Member)], met: [Hit]) {
    var reached = [Hit]()
    var met = [Hit]()
    var queue = [start]
    while !queue.isEmpty {
      let hit = queue.removeFirst()
      if reached.contains(hit) {
        continue
      }
      reached.append(hit)
      for callee in bodies(of: hit).flatMap({ calls(hit.type, $0.uses) }) {
        if processes.contains(callee), callee != start {
          met.append(callee)
        } else {
          queue.append(callee)
        }
      }
    }
    return (reached, reached.flatMap { hit in bodies(of: hit).map { (hit.type, $0) } }, met)
  }
}
