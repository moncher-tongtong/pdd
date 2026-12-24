import dnssd
import Network
import Observation

/// 같은 네트워크의 Mac이 열어 둔 프로젝트를 찾아요.
@MainActor
@Observable
final class NearbyBrowser {
  private(set) var projects: [NearbyProject] = []
  /// 사용자가 로컬 네트워크를 막아서 찾지 못해요.
  private(set) var isBlocked = false

  func run() async {
    while !Task.isCancelled {
      let browser = NetworkBrowser(
        for: .bonjour(NearbyProject.serviceType, domain: "local", includeTxtRecord: true)
      )
      .onStateUpdate { _, state in
        self.isBlocked =
          switch state {
          case .waiting(.dns(let code)),
               .failed(.dns(let code)): code == kDNSServiceErr_PolicyDenied
          default: false
          }
      }
      try? await browser.run { endpoints in
        self.projects = endpoints
          .compactMap { NearbyProject(service: $0.name, record: $0.txtRecord) }
          .sorted { ($0.name, $0.mac, $0.id) < ($1.name, $1.mac, $1.id) }
      }
      // 허락하고 돌아왔는지 다시 봐요.
      do { try await Task.sleep(for: .seconds(2)) } catch { return }
    }
  }
}
