import Foundation

/// 읽을 파일을 찾아요.
enum Files {
  static func swift(in paths: [String]) throws -> [String] {
    try files(in: paths, endings: [".swift"])
  }

  /// Swift 테스트와 서버의 vitest 테스트예요.
  static func tests(in paths: [String]) throws -> [String] {
    try files(in: paths, endings: [".swift", ".spec.ts"])
  }

  /// 폴더는 그 아래에서 `endings`로 끝나는 파일로 풀어요. 경로의 `*` 자리는 ``expand(_:)``로 풀어요.
  private static func files(in paths: [String], endings: [String]) throws -> [String] {
    let manager = FileManager.default
    return try paths.flatMap(expand).flatMap { path in
      var isFolder: ObjCBool = false
      guard manager.fileExists(atPath: path, isDirectory: &isFolder), isFolder.boolValue else {
        return [path]
      }
      return try manager.subpathsOfDirectory(atPath: path)
        .filter { file in endings.contains { file.hasSuffix($0) } }
        .sorted()
        .map { "\(path)/\($0)" }
    }
  }

  /// 경로 조각 `*`를 그 폴더에 지금 있는 항목마다 풀고, 풀어서 없는 경로는 빼요. 셸이 아니라 여기서 풀어야
  /// `--watch` 중에 새로 생긴 폴더도 다음에 읽을 때 잡혀요.
  static func expand(_ pattern: String) -> [String] {
    let parts = pattern.components(separatedBy: "/")
    guard parts.contains("*") else { return [pattern] }
    var paths = parts[0] == "*" ? entries(in: ".") : [parts[0]]
    for part in parts.dropFirst() {
      paths = paths.flatMap { base in
        part == "*"
          ? entries(in: base.isEmpty ? "/" : base).map { "\(base)/\($0)" }
          : ["\(base)/\(part)"]
      }
    }
    return paths.filter { FileManager.default.fileExists(atPath: $0) }
  }

  private static func entries(in folder: String) -> [String] {
    let names = (try? FileManager.default.contentsOfDirectory(atPath: folder)) ?? []
    return names.filter { !$0.hasPrefix(".") }.sorted()
  }

  /// 폴더를 받으면 그 안에서 가장 늦게 바뀐 xcresult 묶음을 골라요. 아직 돌린 결과가 없으면 `nil`이에요. 도는 중이거나 끊긴 테스트의
  /// 묶음에는 `Info.plist`가 없어서 읽을 수 없어요.
  static func result(at path: String) throws -> String? {
    guard FileManager.default.fileExists(atPath: path) else { return nil }
    guard !path.hasSuffix(".xcresult"), !path.hasSuffix(".json") else { return path }
    let bundles = try FileManager.default.contentsOfDirectory(atPath: path)
      .filter { $0.hasSuffix(".xcresult") }
      .map { "\(path)/\($0)" }
      .filter { FileManager.default.fileExists(atPath: "\($0)/Info.plist") }
    return try stamp(bundles).max { $0.value < $1.value }?.key
  }

  /// 파일마다 마지막으로 바뀐 때예요. 이 값이 달라지면 다시 읽어서 보내요.
  static func stamp(_ paths: [String]) throws -> [String: Date] {
    var stamp = [String: Date]()
    for path in paths {
      let attributes = try FileManager.default.attributesOfItem(atPath: path)
      stamp[path] = attributes[.modificationDate] as? Date
    }
    return stamp
  }
}
