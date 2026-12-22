import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// 읽은 구조와 제품 정의를 PDD 서버에 보내요.
struct Sender {
  let server: URL
  var upload: (URLRequest, Data) async throws -> (Data, URLResponse) = {
    try await URLSession.shared.upload(for: $0, from: $1)
  }

  func send(structure: Data, definition: Data?) async throws {
    if let definition {
      try await put(definition, to: "api/definition")
    }
    try await put(structure, to: "api/structure")
  }

  private func put(_ body: Data, to path: String) async throws {
    var request = URLRequest(url: server.appending(path: path))
    request.httpMethod = "PUT"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    let (answer, response) = try await upload(request, body)
    guard let status = (response as? HTTPURLResponse)?.statusCode, 200..<300 ~= status else {
      throw Failure(
        errorDescription: "서버가 \(path) 요청을 받지 않았어요. \(String(decoding: answer, as: UTF8.self))"
      )
    }
  }
}
