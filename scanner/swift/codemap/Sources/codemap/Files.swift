import Foundation

/// 읽을 파일을 찾아요.
enum Files {
  /// 폴더는 그 아래의 Swift 파일로 풀어요.
  static func swift(in paths: [String]) throws -> [String] {
    let manager = FileManager.default
    return try paths.flatMap { path in
      var isFolder: ObjCBool = false
      guard manager.fileExists(atPath: path, isDirectory: &isFolder), isFolder.boolValue else {
        return [path]
      }
      return try manager.subpathsOfDirectory(atPath: path)
        .filter { $0.hasSuffix(".swift") }
        .sorted()
        .map { "\(path)/\($0)" }
    }
  }

  /// 폴더를 받으면 그 안에서 가장 늦게 바뀐 xcresult 묶음을 골라요.
  static func result(at path: String) throws -> String? {
    guard !path.hasSuffix(".xcresult") else { return path }
    let bundles = try FileManager.default.contentsOfDirectory(atPath: path)
      .filter { $0.hasSuffix(".xcresult") }
      .map { "\(path)/\($0)" }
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
