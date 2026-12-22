import Foundation

/// 테스트가 디스크에서 읽는 저장소예요. 시뮬레이터에서만 닿아요.
enum Repository {
  static let root: URL = .init(filePath: #filePath)
    .deletingLastPathComponent() // Sources 폴더
    .deletingLastPathComponent() // Tests 폴더
    .deletingLastPathComponent() // 저장소 루트

  static func swiftFiles() -> [URL] {
    let enumerator = FileManager.default.enumerator(
      at: root,
      includingPropertiesForKeys: nil,
      options: .skipsHiddenFiles,
    )
    return (enumerator?.allObjects ?? []).compactMap { $0 as? URL }
      .filter { $0.pathExtension == "swift" && !$0.pathComponents.contains("node_modules") }
  }

  static func relativePath(of file: URL) -> String {
    file.path(percentEncoded: false).replacing(root.path(percentEncoded: false), with: "")
  }
}
