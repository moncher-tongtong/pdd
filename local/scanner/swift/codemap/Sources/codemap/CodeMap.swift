import Foundation

/// Swift 코드를 읽어 ``Structure``를 JSON으로 내놓아요.
///
/// `codemap --sources <경로>... [--tests <경로>...] [--results <xcresult나 폴더>]`로 부르면 표준 출력에 써요.
/// 경로는 Swift 파일이나 폴더예요.
///
/// `--send <서버 주소>`를 붙이면 표준 출력에 쓰지 않고 PDD 서버에 보내요. `--definition <제품 정의>`를 함께
/// 주면 제품 정의도 보내요. `--watch`를 붙이면 끝나지 않고 파일이 바뀔 때마다 다시 보내요.
@main
enum CodeMap {
  static func main() async {
    do {
      let options = try Options(CommandLine.arguments.dropFirst())
      guard let server = options.server else {
        return try FileHandle.standardOutput.write(contentsOf: structure(options))
      }
      let sender = Sender(server: server)
      guard options.watches else {
        return try await send(options, with: sender)
      }
      try await watch(options, with: sender)
    } catch {
      say(error.localizedDescription)
      exit(1)
    }
  }

  private static func watch(_ options: Options, with sender: Sender) async throws {
    var sent: [String: Date]?
    var complaint = ""
    while true {
      do {
        let stamp = try Files.stamp(inputs(options))
        if stamp != sent {
          try await send(options, with: sender)
          sent = stamp
          complaint = ""
          say("맵을 보냈어요")
        }
      } catch {
        if error.localizedDescription != complaint {
          complaint = error.localizedDescription
          say(complaint)
        }
      }
      try await Task.sleep(for: .milliseconds(500))
    }
  }

  private static func send(_ options: Options, with sender: Sender) async throws {
    try await sender.send(
      structure: structure(options),
      definition: options.definition.map { try Data(contentsOf: URL(filePath: $0)) },
    )
  }

  private static func structure(_ options: Options) throws -> Data {
    var structure = try Reader.structure(
      sources: Files.swift(in: options.sources).map { try ($0, read($0)) },
      tests: Files.swift(in: options.tests).map(read),
    )
    if let xcresult = try options.results.flatMap(Files.result) {
      structure.results = try TestResults(xcresult: xcresult)
    }
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
    return try encoder.encode(structure)
  }

  private static func inputs(_ options: Options) throws -> [String] {
    try Files.swift(in: options.sources + options.tests)
      + [options.definition, options.results.flatMap(Files.result)].compactMap(\.self)
  }

  private static func read(_ path: String) throws -> String {
    try String(contentsOfFile: path, encoding: .utf8)
  }

  private static func say(_ message: String) {
    FileHandle.standardError.write(Data("\(message)\n".utf8))
  }
}
