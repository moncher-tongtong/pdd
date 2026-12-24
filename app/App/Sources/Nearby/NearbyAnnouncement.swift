#if os(macOS)
import dnssd
import Foundation
import Network
import Observation

/// 이 Mac의 서버를 같은 네트워크의 기기에 Bonjour로 알려요. 로그인하지 않은 사람도 들을 수 있어서 어떤 프로젝트가 있는지는 알리지 않아요. 놓으면 그만 알려요.
@MainActor
@Observable
final class NearbyAnnouncement {
  /// 사용자가 로컬 네트워크를 막아서 알리지 못해요.
  private(set) var isBlocked = false
  @ObservationIgnored private var service: DNSServiceRef?

  init(mac: String, port: UInt16) {
    let record = NWTXTRecord(["mac": mac, "origin": NearbyMac.origin]).data
    record.withUnsafeBytes { record in
      // 이름이 같은 것이 있으면 시스템이 번호를 붙여요. 보여 줄 이름은 `record`에 있어요.
      _ = DNSServiceRegister(
        &service,
        0,
        0,
        mac,
        NearbyMac.serviceType,
        "local",
        nil,
        port.bigEndian,
        UInt16(record.count),
        record.baseAddress,
        { _, _, code, _, _, _, announcement in
          guard let announcement else { return }
          let told = Unmanaged<NearbyAnnouncement>.fromOpaque(announcement).takeUnretainedValue()
          Task { @MainActor in told.isBlocked = code == kDNSServiceErr_PolicyDenied }
        },
        Unmanaged.passUnretained(self).toOpaque(),
      )
    }
    DNSServiceSetDispatchQueue(service, .main)
  }

  isolated deinit {
    DNSServiceRefDeallocate(service)
  }
}
#endif
