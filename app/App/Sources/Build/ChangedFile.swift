import PDDApi

/// 만들면서 바뀐 파일 하나예요.
struct ChangedFile: Identifiable, Equatable {
  typealias Kind = Components.Schemas.FileChangeKind

  let path: String
  /// 옮긴 파일이면 앞의 경로예요.
  let was: String?
  let kind: Kind
  let added: Int
  let removed: Int
  /// 글이 아닌 파일이나 이름만 바뀐 파일은 볼 줄이 없어요.
  let patch: Patch?

  var id: String {
    path
  }

  /// 펼쳐 두면 다른 파일을 찾아가기 어려울 만큼 길어요.
  var isLong: Bool {
    (patch?.lines.count ?? 0) > 2000
  }
}

extension ChangedFile {
  init(_ change: Components.Schemas.FileChangeDto) {
    path = change.path
    was = change.was
    kind = change.kind.value1
    added = Int(change.added)
    removed = Int(change.removed)
    patch = change.patch.isEmpty ? nil : Patch(unified: change.patch)
  }
}
