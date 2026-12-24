// 실제로 배포하는 것은 macOS용뿐이에요.
#if os(macOS)
import Foundation
import Testing

struct WatchTests {
  private final class Marker {}

  @Test
  func `띄운 프로그램이 꺼지면 함께 꺼져요`() async throws {
    let codemap = Bundle(for: Marker.self).bundleURL.deletingLastPathComponent()
      .appending(path: "codemap")
    let parent = Process()
    let output = Pipe()
    parent.executableURL = URL(filePath: "/bin/sh")
    parent.arguments = [
      "-c",
      #""$0" --sources "$0" --send http://127.0.0.1:9 --watch 2>/dev/null >&2 & echo $!; sleep 1"#,
      codemap.path(percentEncoded: false),
    ]
    parent.standardOutput = output
    try parent.run()
    let printed = String(decoding: output.fileHandleForReading.availableData, as: UTF8.self)
    let watcher = try #require(pid_t(printed.trimmingCharacters(in: .newlines)))
    #expect(kill(watcher, 0) == 0)
    parent.waitUntilExit()

    try await Task.sleep(for: .seconds(2))

    #expect(kill(watcher, 0) == -1)
    kill(watcher, SIGKILL)
  }
}
#endif
