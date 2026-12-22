import Foundation
import Testing
@testable import codemap

struct FilesTests {
  private let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)

  @Test
  func `폴더에서는 가장 늦게 바뀐 xcresult 묶음을 골라요`() throws {
    try make("old.xcresult", modified: 100)
    try make("new.xcresult", modified: 300)
    try make("notes.txt", modified: 900)
    defer { try? FileManager.default.removeItem(at: folder) }

    #expect(try Files.result(at: folder.path) == folder.appending(path: "new.xcresult").path)
  }

  @Test
  func `xcresult 묶음을 받으면 그대로 써요`() throws {
    #expect(try Files.result(at: "Logs/run.xcresult") == "Logs/run.xcresult")
  }

  @Test
  func `파일이 바뀌면 바뀐 때가 달라져요`() throws {
    try make("Home.swift", modified: 100)
    defer { try? FileManager.default.removeItem(at: folder) }
    let path = folder.appending(path: "Home.swift").path
    let before = try Files.stamp([path])

    try make("Home.swift", modified: 200)

    #expect(try Files.stamp([path]) != before)
  }

  @Test
  func `별 자리는 읽을 때마다 지금 있는 폴더로 풀어요`() throws {
    try make("Hello/Sources/Hello.swift", modified: 100)
    try make("Notes/Readme.md", modified: 100)
    defer { try? FileManager.default.removeItem(at: folder) }
    let pattern = "\(folder.path)/*/Sources"
    #expect(Files.expand(pattern) == ["\(folder.path)/Hello/Sources"])

    try make("Mood/Sources/Mood.swift", modified: 100)

    #expect(try Files.swift(in: [pattern]) == [
      "\(folder.path)/Hello/Sources/Hello.swift",
      "\(folder.path)/Mood/Sources/Mood.swift",
    ])
  }

  private func make(_ name: String, modified seconds: TimeInterval) throws {
    let manager = FileManager.default
    let path = folder.appending(path: name).path
    try manager.createDirectory(
      atPath: (path as NSString).deletingLastPathComponent,
      withIntermediateDirectories: true,
    )
    manager.createFile(atPath: path, contents: nil)
    try manager.setAttributes(
      [.modificationDate: Date(timeIntervalSince1970: seconds)],
      ofItemAtPath: path,
    )
  }
}
