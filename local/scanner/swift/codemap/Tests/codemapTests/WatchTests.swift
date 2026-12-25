// 실제로 배포하는 것은 macOS용뿐이에요.
#if os(macOS)
import Foundation
import Testing

struct WatchTests {
  private final class Marker {}

  @Test
  func `띄운 프로그램이 꺼지면 함께 꺼져요`() async throws {
    let watcher = try launch(from: "sleep 1")
    #expect(kill(watcher, 0) == 0)
    #expect(try await isGone(watcher))
  }

  @Test
  func `켜지기 전에 띄운 프로그램이 꺼져도 꺼져요`() async throws {
    #expect(try await isGone(launch(from: "exit")))
  }

  /// 스캐너를 띄우고 `command`까지 하면 꺼지는 프로그램에서 스캐너를 켜요.
  private func launch(from command: String) throws -> pid_t {
    let codemap = Bundle(for: Marker.self).bundleURL.deletingLastPathComponent()
      .appending(path: "codemap")
    let parent = Process()
    let output = Pipe()
    parent.executableURL = URL(filePath: "/bin/sh")
    parent.arguments = [
      "-c",
      """
      "$0" --sources "$0" --send http://127.0.0.1:9 --watch 2>/dev/null >&2 & echo $!; \(command)
      """,
      codemap.path(percentEncoded: false),
    ]
    parent.standardOutput = output
    try parent.run()
    let printed = String(decoding: output.fileHandleForReading.availableData, as: UTF8.self)
    return try #require(pid_t(printed.trimmingCharacters(in: .newlines)))
  }

  /// 10초까지 기다리고, 그때도 남아 있으면 꺼요.
  private func isGone(_ watcher: pid_t) async throws -> Bool {
    for _ in 0 ..< 100 where kill(watcher, 0) == 0 {
      try await Task.sleep(for: .milliseconds(100))
    }
    return kill(watcher, SIGKILL) == -1
  }
}
#endif
