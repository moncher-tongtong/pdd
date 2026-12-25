import Foundation
import Security

/// 키체인에 넣어 두는 것이에요. 앱을 지워도 남아요.
enum Ticket {
  static var kept: String? {
    var found: CFTypeRef?
    SecItemCopyMatching(item(with: [kSecReturnData: true]), &found)
    return (found as? Data).flatMap { String(data: $0, encoding: .utf8) }
  }

  static func keep(_ text: String) {
    SecItemAdd(item(with: [kSecValueData: Data(text.utf8)]), nil)
  }

  private static func item(with more: [CFString: Any]) -> CFDictionary {
    let ticket: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrAccount: "ticket",
    ]
    return ticket.merging(more) { $1 } as CFDictionary
  }
}
