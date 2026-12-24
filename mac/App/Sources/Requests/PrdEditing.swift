import PDDApi

/// 고치고 있는 PRD예요. 처음에 무엇을 보고 고치기 시작했는지도 함께 들고 있어요.
struct PrdEditing: Equatable {
  var draft: PrdDraft
  private(set) var seen: PrdDraft
  private(set) var version: Double

  init?(_ prd: RequestPrd) {
    guard let document = prd.prd?.value1, let version = prd.version else { return nil }
    seen = PrdDraft(document)
    draft = seen
    self.version = version
  }

  var isChanged: Bool {
    draft != seen
  }

  /// 저장하는 동안 이어 적은 것을 계속 고쳐요. 보낸 뒤에 고친 칸은 적던 대로 두고, 나머지는 저장한 것으로 채워요.
  mutating func carryOn(from sent: PrdEditing, to saved: PrdEditing) {
    seen = sent.draft
    catchUp(with: saved)
  }

  /// 그사이 바뀐 PRD를 보고 이어서 고쳐요. 내가 고친 칸은 적던 대로 두고, 나머지는 바뀐 것으로 채워요.
  mutating func catchUp(with latest: PrdEditing) {
    let mine = self
    self = latest
    func keep(_ field: WritableKeyPath<PrdDraft, some Equatable>) {
      if mine.draft[keyPath: field] != mine.seen[keyPath: field] {
        draft[keyPath: field] = mine.draft[keyPath: field]
      }
    }
    keep(\.can)
    keep(\.hypothesis)
    keep(\.rules)
    keep(\.screens)
    keep(\.excluded)
    keep(\.events)
    keep(\.uncounted)
    keep(\.decided)
    keep(\.open)
  }
}
