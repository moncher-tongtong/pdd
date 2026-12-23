import Foundation
import OpenAPIRuntime

/// 서버가 요청을 받지 않았어요. 까닭은 서버가 적은 말을 그대로 써요.
struct ServerRefusal: LocalizedError {
  let errorDescription: String?
}

extension ServerRefusal {
  private struct Body: Decodable {
    let message: String
  }

  init(_ payload: UndocumentedPayload) async throws {
    let data = try await Data(collecting: payload.body ?? HTTPBody(), upTo: 1 << 20)
    errorDescription = try JSONDecoder().decode(Body.self, from: data).message
  }
}
