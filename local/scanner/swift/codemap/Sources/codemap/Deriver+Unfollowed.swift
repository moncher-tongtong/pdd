/// 스캐너가 끝까지 따라가지 못하는 코드예요. `AppDelegate`와 `ViewModifier`, 모델의 `init`과 `didSet`, 타입을 모르는 값으로 부른
/// 메서드가 여기에 들어요. 이 코드가 부르는 처리와 띄우는 화면은 플래그를 꺼도 갈 수 있다고 봐요.
extension Deriver {
  /// - Parameter reached: 화면에서부터 따라가 닿은 메서드예요.
  func addUnfollowedWays(reached: Set<Hit>) {
    let targets = Set(
      nodes.filter { ["overlay", "process", "screen"].contains($0.kind) }.map(\.anchor)
    )
    var queue = types.values.flatMap { type in
      type.members.flatMap { member in
        let hit = Hit(type: type.name, member: member.name)
        let isFollowed = isView(type.name)
          ? followed.contains(type.name)
          : reached.contains(hit) && !member.views.contains { isView($0.type) }
        return isFollowed || isEntry(type.name) ? unseenCalls(of: member, by: hit) : [hit]
      }
    }
    var seen = Set<Hit>()
    while let hit = queue.popLast() {
      if !seen.insert(hit).inserted {
        continue
      }
      var opened = [hit.anchor]
      for member in bodies(of: hit) {
        let views = member.views.map(\.type).filter(isView)
        opened += views
        queue += views
          .flatMap { view in members(of: view).map { Hit(type: view, member: $0.name) } }
        queue += member.references.flatMap { callees(of: $0.chain, by: hit.type) }
      }
      for target in opened where targets.contains(target) {
        ways.add(nodes[0].anchor, target, gates: [])
      }
    }
  }

  /// 따라간 멤버에 있지만 길로 모으지 못한 부름이에요. 앱의 본문에서 부르는 메서드와 모델에서 이름만 넘긴 메서드, 어느 메서드인지
  /// 풀지 못한 부름이 여기에 들어요.
  private func unseenCalls(of member: Facts.Member, by caller: Hit) -> [Hit] {
    member.references.map(\.chain)
      .filter {
        if isView(caller.type) {
          resolve(caller.type, $0) == nil
        } else {
          isEntry(caller.type) || resolve(caller.type, $0) == nil || !member.uses.contains($0)
        }
      }
      .flatMap { callees(of: $0, by: caller.type) }
      .filter { $0 != caller }
  }

  /// 이름 사슬이 부르는 메서드예요. 풀지 못하면 부를 수 있는 메서드를 모두 모아요.
  private func callees(of chain: [String], by caller: String) -> [Hit] {
    if let hit = resolve(caller, chain) {
      return [hit]
    }
    guard let name = chain.last else { return [] }
    return (owners[name] ?? []).filter { mayCall($0, caller, chain) }
      .map { Hit(type: $0, member: name) }
  }
}
