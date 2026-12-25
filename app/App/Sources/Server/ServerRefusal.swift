import Foundation
import HTTPTypes
import OpenAPIRuntime

/// 서버가 요청을 받지 않았거나, 서버 앞의 프록시가 대신 답했어요. 서버가 까닭을 적었으면 그 말을 그대로 써요.
struct ServerRefusal: LocalizedError {
  let errorDescription: String?
  /// 서버가 답한 것이 아니면 없어요.
  var status: HTTPResponse.Status?

  /// 찾는 것이 서버에 없어서인지예요.
  var isMissing: Bool {
    status == .notFound
  }
}

extension ServerRefusal {
  /// 적은 칸이 여러 개 틀리면 까닭도 여러 개예요.
  private struct Body<Message: Decodable>: Decodable {
    let message: Message
  }

  /// 서버 앞에 있는 프록시가 대신 답하면 적힌 글도 상태도 서버의 것이 아니라서 쓰지 않아요.
  init(_ body: HTTPBody?, status: HTTPResponse.Status) async {
    if let reason = await Self.reason(in: body) {
      self.init(errorDescription: reason, status: status)
    } else {
      self.init(errorDescription: "서버가 잠시 응답하지 못하고 있어요. 잠시 뒤에 다시 시도해 주세요.")
    }
  }

  private static func reason(in body: HTTPBody?) async -> String? {
    guard
      let body,
      let data = try? await Data(collecting: body, upTo: 1 << 20)
    else { return nil }
    let decoder = JSONDecoder()
    if let reasons = try? decoder.decode(Body<[String]>.self, from: data) {
      return reasons.message.joined(separator: "\n")
    }
    return try? decoder.decode(Body<String>.self, from: data).message
  }
}
