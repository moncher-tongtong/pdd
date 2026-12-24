import Foundation
import Testing
@testable import PDD

@MainActor
struct ServerAddressTests {
  private let name = "ServerAddressTests-\(UUID())"
  private let defaults: UserDefaults

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    // 테스트를 돌릴 때 주는 실행 인자가 여기에도 보여서 비워요.
    defaults.setVolatileDomain([:], forName: UserDefaults.argumentDomain)
  }

  @Test
  func `실행할 때 적은 주소가 앱에 적힌 주소보다 먼저예요`() {
    defaults.setVolatileDomain(
      ["server": "https://pdd.example.com"],
      forName: UserDefaults.argumentDomain,
    )
    #expect(ServerAddress.url(in: defaults).absoluteString == "https://pdd.example.com")
  }

  @Test
  func `적지 않으면 앱에 적힌 주소를 써요`() {
    #expect(ServerAddress.url(in: defaults).absoluteString == "http://127.0.0.1:3000")
  }

  @Test(arguments: [
    ("127.0.0.1:3000", "http://127.0.0.1:3000"),
    ("http://127.0.0.1:3000/", "http://127.0.0.1:3000"),
    ("https://pdd.example.com/shop//", "https://pdd.example.com/shop"),
  ])
  func `주소만 적거나 끝에 빗금을 붙여도 서버로 알아들어요`(address: String, url: String) {
    defaults.setVolatileDomain(["server": address], forName: UserDefaults.argumentDomain)
    #expect(ServerAddress.url(in: defaults).absoluteString == url)
  }

  @Test(arguments: ["", "https://", "ftp://pdd.example.com", "빈 칸", "file:///tmp/Shop"])
  func `서버의 주소가 아니면 받지 않아요`(address: String) {
    #expect(ServerAddress.url(from: address) == nil)
  }
}
