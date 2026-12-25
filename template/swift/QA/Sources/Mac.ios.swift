import Foundation

/// 시험 안에서는 할 수 없어서 `pdd qa`가 Mac에서 해 주는 일이에요.
struct Mac {
  struct Problem: Error, CustomStringConvertible {
    let description: String
  }

  struct Addresses {
    let server: URL
    /// 앱과 같은 사람으로 부르는 서버예요.
    let serverAsUser: URL
  }

  private struct Answer: Decodable {
    let server: URL?
    let serverAsUser: URL?
    let text: String?
    let problem: String?
  }

  private struct Nothing: Encodable {}

  private let address: URL
  private let simulator: String

  init() throws {
    let environment = ProcessInfo.processInfo.environment
    guard
      let address = environment["QA_HOST"].flatMap(URL.init(string:)),
      let simulator = environment["SIMULATOR_UDID"]
    else { throw Problem(description: "시나리오는 `mise run qa`로 돌려요.") }
    self.address = address
    self.simulator = simulator
  }

  /// 앱과 서버를 처음 깐 때로 되돌려요.
  func fresh(_ bundle: String) async throws -> Addresses {
    let answer = try await ask("fresh", ["simulator": simulator, "bundle": bundle])
    guard let server = answer.server, let serverAsUser = answer.serverAsUser
    else { throw Problem(description: "`pdd qa`가 서버의 주소를 알려 주지 않았어요.") }
    return Addresses(server: server, serverAsUser: serverAsUser)
  }

  /// 앱을 지웠다 다시 깔아요.
  func reinstall() async throws {
    _ = try await ask("reinstall", Nothing())
  }

  func push(_ payload: Data) async throws {
    _ = try await ask("push", payload)
  }

  func showFace(isRight: Bool) async throws {
    _ = try await ask("face", ["isRight": isRight])
  }

  func connect(_ isOn: Bool) async throws {
    _ = try await ask("network", ["isOn": isOn])
  }

  /// 앱이 꺼진 까닭과 자리예요.
  func crash() async throws -> String {
    try await ask("crash", Nothing()).text ?? ""
  }

  /// 앱이 서버와 주고받은 것이에요.
  func story() async throws -> String {
    try await ask("story", Nothing()).text ?? ""
  }

  /// 시나리오를 마쳐요. 화면에는 드러나지 않은 문제가 있으면 돌려줘요.
  func finish() async throws -> String? {
    try await ask("finish", Nothing()).problem
  }

  private func ask(_ path: String, _ body: some Encodable) async throws -> Answer {
    try await ask(path, JSONEncoder().encode(body))
  }

  private func ask(_ path: String, _ body: Data) async throws -> Answer {
    var request = URLRequest(url: address.appending(path: path))
    request.httpMethod = "POST"
    request.httpBody = body
    let (data, response) = try await URLSession.shared.data(for: request)
    let answer = try JSONDecoder().decode(Answer.self, from: data)
    guard (response as? HTTPURLResponse)?.statusCode == 200
    else { throw Problem(description: "Mac에서 `\(path)`를 하지 못했어요. \(answer.problem ?? "")") }
    return answer
  }
}
