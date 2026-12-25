import Foundation

/// 테스트가 디스크에서 읽는 저장소예요. 이 Mac과 시뮬레이터에서만 닿아요.
enum Repository {
  static let root: URL = .init(filePath: #filePath)
    .deletingLastPathComponent() // Sources 폴더
    .deletingLastPathComponent() // Tests 폴더
    .deletingLastPathComponent() // 저장소 루트

  /// 사람과 에이전트가 쓰는 코드예요. `Api`는 만든 코드라 빼요.
  static func swiftFiles() -> [URL] {
    ["App", "Core", "Features", "QA", "Tests", "Tuist"].flatMap { folder in
      let enumerator = FileManager.default.enumerator(
        at: root.appending(path: folder),
        includingPropertiesForKeys: nil,
        options: .skipsHiddenFiles,
      )
      return (enumerator?.allObjects ?? []).compactMap { $0 as? URL }
        .filter { $0.pathExtension == "swift" }
    }
  }

  /// 저장소가 `/tmp`처럼 링크를 거친 폴더에 있으면 시뮬레이터에서는 파일의 경로에만 `/private`이 붙어요.
  static func relativePath(of file: URL) -> String {
    let path = file.path(percentEncoded: false)
    let root = path.firstRange(of: root.path(percentEncoded: false))
    return root.map { String(path[$0.upperBound...]) } ?? path
  }
}
