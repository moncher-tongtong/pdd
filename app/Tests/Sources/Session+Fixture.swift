import Foundation
import PDDServerApi
@testable import PDD

extension Session {
  /// 브라우저에서 로그인을 마치고 돌아온 것으로 쳐요. 누가 들어오는지는 `postSession`의 답이 정해요.
  func signIn() async {
    await signIn { $0.appending(queryItems: [.init(name: "code", value: "code")]) }
  }
}

extension Session.Visit {
  /// 아무도 주지 않으면 로그인하지 않은 것이에요.
  static func fixture(_ person: String?) -> Self {
    .init(me: person.map { .init(value1: .init(id: $0, name: $0, login: $0)) })
  }
}
