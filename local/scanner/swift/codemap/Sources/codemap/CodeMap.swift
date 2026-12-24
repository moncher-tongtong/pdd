import Foundation

/// 앱 저장소의 코드를 읽어 ``Structure``를 JSON으로 내놓아요.
///
/// `codemap --sources <경로>... [--tests <경로>...] [--results <결과>...]`로 부르면 표준 출력에 써요.
/// 경로는 파일이나 폴더예요. `--sources`에서는 Swift만, `--tests`에서는 vitest의 `.spec.ts`도 읽어요.
///
/// 결과는 저마다 xcresult 묶음, 묶음이 쌓이는 폴더, vitest의 JSON 보고서(`.json`) 가운데 하나예요. 아직 없는
/// 결과는 건너뛰고 나머지를 하나로 합쳐요.
///
/// `--send <서버 주소>`를 붙이면 표준 출력에 쓰지 않고 PDD 서버에 보내요. `--definition <제품 정의>`를 함께
/// 주면 제품 정의도 보내요. `--watch`를 붙이면 띄운 프로그램이 꺼질 때까지 파일이 바뀔 때마다 다시 보내요.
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

  /// 서버가 갑자기 꺼지면 끝내라는 신호가 오지 않아요. 그때는 부모가 바뀌어서 알 수 있어요.
  private static func watch(_ options: Options, with sender: Sender) async throws {
    let parent = getppid()
    var sent: [String: Date]?
    var complaint = ""
    while getppid() == parent {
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
      sources: Files.swift(in: options.sources).map(read),
      tests: Files.tests(in: options.tests).map(read),
    )
    structure.results = try TestResults(
      merging: options.results.compactMap(Files.result)
        .map { try TestResults(path: $0, tests: structure.tests) }
    )
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
    return try encoder.encode(structure)
  }

  private static func inputs(_ options: Options) throws -> [String] {
    try Files.swift(in: options.sources) + Files.tests(in: options.tests)
      + options.results.compactMap(Files.result) + [options.definition].compactMap(\.self)
  }

  private static func read(_ path: String) throws -> (path: String, text: String) {
    try (path, String(contentsOfFile: path, encoding: .utf8))
  }

  private static func say(_ message: String) {
    FileHandle.standardError.write(Data("\(message)\n".utf8))
  }
}
