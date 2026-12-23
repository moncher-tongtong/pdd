#if os(macOS)
import Foundation
import SystemConfiguration

/// 같은 네트워크에서 이 Mac을 부르는 이름이에요.
enum ThisMac {
  static var name: String {
    SCDynamicStoreCopyComputerName(nil, nil) as String? ?? ""
  }

  /// `.local` 이름이 맨 앞이고, 그 이름을 찾지 못하는 네트워크에서 쓸 Wi-Fi와 유선의 IP 주소가 뒤따라요.
  static var hosts: [String] {
    let local = SCDynamicStoreCopyLocalHostName(nil) as String?
    let interfaces = SCDynamicStoreCopyMultiple(
      nil,
      nil,
      ["State:/Network/Interface/en[0-9]+/IPv4"] as CFArray,
    ) as? [String: [String: Any]] ?? [:]
    let addresses = interfaces.sorted { $0.key < $1.key }
      .flatMap { $0.value["Addresses"] as? [String] ?? [] }
    return (local.map { ["\($0).local"] } ?? []) + addresses
  }
}
#endif
