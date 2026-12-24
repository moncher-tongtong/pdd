import Foundation
import OpenAPIRuntime

/// 서버가 요청을 받지 않았어요. 까닭은 서버가 적은 말을 그대로 써요.
struct ServerRefusal: LocalizedError {
  let errorDescription: String?
  /// 찾는 것이 서버에 없어서인지예요.
  var isMissing = false
}

extension ServerRefusal {
  /// 적은 칸이 여러 개 틀리면 까닭도 여러 개예요.
  private struct Body<Message: Decodable>: Decodable {
    let message: Message
  }

  init(_ body: HTTPBody?, isMissing: Bool) async throws {
    self.isMissing = isMissing
    let data = try await Data(collecting: body ?? HTTPBody(), upTo: 1 << 20)
    let decoder = JSONDecoder()
    errorDescription =
      if let reasons = try? decoder.decode(Body<[String]>.self, from: data) {
        reasons.message.joined(separator: "\n")
      } else {
        try decoder.decode(Body<String>.self, from: data).message
      }
  }
}
