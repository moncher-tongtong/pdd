import dnssd
import Foundation
import Network

/// 같은 네트워크에서 PDD를 열어 둔 Mac이에요. 이름은 같은 네트워크의 누구나 적어 보낼 수 있어요.
struct NearbyMac: Identifiable, Equatable {
  /// 앱을 켤 때마다 새로 정해서, 스스로 알린 것을 알아봐요.
  static let origin = UUID().uuidString
  static let serviceType = "_pdd._tcp"

  let id: String
  let name: String

  /// 이 앱이 알렸거나 Mac의 이름을 알리지 않았으면 없어요.
  init?(service: String, record: NWTXTRecord) {
    guard
      record["origin"] != Self.origin,
      let name = record["mac"].map(\.plain),
      !name.isBlank
    else { return nil }
    id = service
    self.name = name
  }

  /// 지금 어디에 떠 있는지 물어요. 꺼진 Mac도 한동안 목록에 남고 Mac의 이름도 바뀔 수 있어서 열 때마다 새로 물어요.
  @MainActor
  func located() async -> ServerID? {
    final class Asker {
      let answers: AsyncStream<ServerID?>.Continuation

      init(answers: AsyncStream<ServerID?>.Continuation) {
        self.answers = answers
      }
    }

    let (answers, continuation) = AsyncStream<ServerID?>.makeStream()
    let asker = Unmanaged.passRetained(Asker(answers: continuation))
    defer { asker.release() }
    var question: DNSServiceRef?
    let code = DNSServiceResolve(
      &question,
      0,
      0,
      id,
      Self.serviceType,
      "local",
      { _, _, _, code, _, host, port, _, _, asker in
        guard code == kDNSServiceErr_NoError, let host, let asker else { return }
        Unmanaged<Asker>.fromOpaque(asker).takeUnretainedValue().answers
          .yield(ServerID(host: String(cString: host), port: UInt16(bigEndian: port)))
      },
      asker.toOpaque(),
    )
    guard code == kDNSServiceErr_NoError else { return nil }
    defer { DNSServiceRefDeallocate(question) }
    DNSServiceSetDispatchQueue(question, .main)
    return try? await within(.seconds(5)) { await answers.first { _ in true } ?? nil }
  }
}

extension String {
  /// 줄을 바꾸거나 글자의 방향을 뒤집어 다른 이름처럼 보이게 하는 글자를 뺀 것이에요.
  fileprivate var plain: String {
    String(String.UnicodeScalarView(unicodeScalars.filter {
      switch $0.properties.generalCategory {
      case .control,
           .format,
           .lineSeparator,
           .paragraphSeparator: false
      default: true
      }
    }))
  }
}
