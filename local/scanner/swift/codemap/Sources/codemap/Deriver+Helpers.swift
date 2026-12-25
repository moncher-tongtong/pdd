/// 뷰를 나눠 담은 프로퍼티와 함수인 헬퍼를, 그것을 쓰는 자리에 놓인 것으로 봐요.
extension Deriver {
  private typealias Uses = [String: [(user: String, reference: Facts.Reference)]]

  /// 뷰의 멤버와 그 멤버가 보이는 자리예요. `if`로 감싼 자리에서만 쓰는 헬퍼는 그 `if`의 플래그로 감싼 것이고, `sheet`처럼
  /// 띄우는 자리에서만 쓰는 헬퍼의 뷰는 띄우는 뷰예요.
  func members(in place: Place) -> [Placed<Facts.Member>] {
    let own = placed[place.view] ?? members(placedIn: place.view)
    placed[place.view] = own
    return own.map { inner, member in
      (Place(view: place.view, gates: place.gates.union(inner.gates)), member)
    }
  }

  private func members(placedIn view: String) -> [Placed<Facts.Member>] {
    let members = members(of: view)
    let uses = helperUses(in: view, members)
    var ways: Ways = [:]
    for (name, uses) in uses {
      for (user, reference) in uses {
        ways.add(user, name, gates: gates(Place(view: view), reference.gates))
      }
    }
    let gates = ways.spread(over: members.map(\.name))
    let openings = openings(of: members.map(\.name), uses)
    return members.map { member in
      var member = member
      if let kind = openings[member.name] {
        for index in member.views.indices {
          if case .whole = member.views[index].spot {
            member.views[index].spot = .opened(kind)
          }
        }
      }
      return (Place(view: view, gates: gates[member.name] ?? []), member)
    }
  }

  /// SwiftUI가 부르는 멤버와 다른 타입에서 부르는 헬퍼는 그 자리의 플래그를 몰라서, 언제나 쓰는 것으로 봐요.
  private func helperUses(in view: String, _ members: [Facts.Member]) -> Uses {
    let helpers = Set(members.map(\.name)).subtracting(["body", "init", "updateUIView"])
      .filter { !outsideUses.contains(Hit(type: view, member: $0)) }
    var uses: Uses = [:]
    for user in members {
      for reference in user.references {
        guard
          let name = reference.chain.last,
          [[name], ["self", name], ["Self", name], [view, name]].contains(reference.chain),
          helpers.contains(name),
          name != user.name
        else { continue }
        uses[name, default: []].append((user.name, reference))
      }
    }
    return uses
  }

  /// 헬퍼를 쓰는 자리가 모두 띄우는 자리면 그 노드의 종류예요.
  private func openings(of members: [String], _ uses: Uses) -> [String: String] {
    var inline = Set(members).subtracting(uses.keys)
    var openings = [String: String]()
    var found = -1
    while found < inline.count + openings.count {
      found = inline.count + openings.count
      for name in members {
        for (user, reference) in uses[name] ?? [] {
          switch reference.spot {
          case .opened(let kind):
            openings[name] = kind
          case .whole where !inline.contains(user):
            openings[name] = openings[name] ?? openings[user]
          case .whole,
               .piece:
            inline.insert(name)
          }
        }
      }
    }
    return openings.filter { !inline.contains($0.key) }
  }
}
