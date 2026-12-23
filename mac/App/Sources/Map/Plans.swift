import PDDApi

/// 맵의 한 자리에 붙은 아이디어와 바로 시작한 작업이에요. 아이디어에서 나온 작업과 다른 자리의 것은 들지 않아요.
struct Plans {
  let ideas: [Idea]
  let works: [Request]

  init(at place: MapPlace, ideas: [Idea], requests: [Request]) {
    /// 이름은 올릴 때의 것이라 그 뒤에 바뀌었을 수 있어서 보지 않아요.
    func holds(_ other: MapPlace?) -> Bool {
      other?.kind == place.kind && other?.id == place.id
    }
    self.ideas = ideas.filter { holds($0.place?.value1) }
    works = requests.filter { $0.direct && holds($0.place?.value1) }
  }
}
