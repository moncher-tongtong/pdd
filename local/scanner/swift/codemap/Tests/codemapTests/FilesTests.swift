import Foundation
import Testing
@testable import codemap

struct FilesTests {
  private let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)

  @Test
  func `폴더에서는 끝까지 돌린 것 가운데 가장 늦게 바뀐 xcresult 묶음을 골라요`() throws {
    try make("old.xcresult/Info.plist", modified: 100)
    try make("new.xcresult/Info.plist", modified: 300)
    try make("stopped.xcresult/Staging/log", modified: 600)
    try make("notes.txt", modified: 900)
    for (name, seconds) in [("old", 100.0), ("new", 300.0), ("stopped", 600.0)] {
      try FileManager.default.setAttributes(
        [.modificationDate: Date(timeIntervalSince1970: seconds)],
        ofItemAtPath: folder.appending(path: "\(name).xcresult").path,
      )
    }
    defer { try? FileManager.default.removeItem(at: folder) }

    #expect(try Files.result(at: folder.path) == folder.appending(path: "new.xcresult").path)
  }

  @Test
  func `xcresult 묶음이나 JSON 보고서를 받으면 그대로 써요`() throws {
    try make("run.xcresult", modified: 100)
    try make("server-test.json", modified: 100)
    defer { try? FileManager.default.removeItem(at: folder) }

    for path in ["run.xcresult", "server-test.json"].map({ folder.appending(path: $0).path }) {
      #expect(try Files.result(at: path) == path)
    }
  }

  @Test
  func `아직 없는 결과는 건너뛰고 생기면 찾아요`() throws {
    let report = folder.appending(path: "server-test.json").path
    #expect(try Files.result(at: folder.path) == nil)
    #expect(try Files.result(at: report) == nil)

    try make("server-test.json", modified: 100)
    defer { try? FileManager.default.removeItem(at: folder) }

    #expect(try Files.result(at: folder.path) == nil)
    #expect(try Files.result(at: report) == report)
  }

  @Test
  func `vitest 테스트는 테스트 폴더에서만 읽어요`() throws {
    try make("hello.spec.ts", modified: 100)
    try make("hello.ts", modified: 100)
    try make("HelloTests.swift", modified: 100)
    defer { try? FileManager.default.removeItem(at: folder) }

    #expect(try Files.swift(in: [folder.path]) == ["\(folder.path)/HelloTests.swift"])
    #expect(try Files.tests(in: [folder.path]) == [
      "\(folder.path)/HelloTests.swift",
      "\(folder.path)/hello.spec.ts",
    ])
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
