import PDDApi

/// 만들면서 바뀐 파일과, 모두 더해 몇 줄이 바뀌었는지예요.
struct BuildChanges: Equatable {
  let count: Int
  let added: Int
  let removed: Int
  let files: [ChangedFile]
}

extension BuildChanges {
  init(_ changes: Components.Schemas.BuildChangesDto) {
    count = changes.count
    added = changes.added
    removed = changes.removed
    files = changes.files.map(ChangedFile.init)
  }
}
