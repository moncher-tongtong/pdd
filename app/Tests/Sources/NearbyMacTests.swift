import Foundation
import Network
import Testing
@testable import PDD

struct NearbyMacTests {
  private func found(_ record: [String: String]) -> NearbyMac? {
    NearbyMac(service: "민지의 Mac", record: NWTXTRecord(record))
  }

  @Test
  func `알린 Mac의 이름을 보여 줘요`() {
    #expect(found(["mac": "민지의 Mac", "origin": "다른 앱"])?.name == "민지의 Mac")
  }

  @Test
  func `스스로 알린 것과 이름을 알리지 않은 것은 보여 주지 않아요`() {
    #expect(found(["mac": "이 Mac", "origin": NearbyMac.origin]) == nil)
    #expect(found(["origin": "다른 앱"]) == nil)
    #expect(found(["mac": " \n\u{200B}"]) == nil)
  }

  @Test
  func `줄을 바꾸거나 글자의 방향을 뒤집는 글자는 빼고 보여 줘요`() {
    #expect(found(["mac": "민지의\u{2028} \u{202E}Mac\n\u{0}"])?.name == "민지의 Mac")
  }

  @Test(arguments: [
    ("minji.local.", "http://minji.local:3000"),
    ("Mac-2.local", "http://Mac-2.local:3000")
  ])
  func `같은 네트워크의 컴퓨터 이름이면 그 서버로 가요`(host: String, url: String) throws {
    #expect(try ServerID(host: host, port: 3000) == .remote(#require(URL(string: url))))
  }

  @Test(arguments: [
    ("pdd.example.com.", 3000),
    ("evil.example.com/.local", 3000),
    ("a@evil.example.com#.local", 3000),
    ("evil.example.com:80\\032.local.", 3000),
    ("127.0.0.1", 3000),
    (".local", 3000),
    ("minji.local", 0),
  ] as [(String, UInt16)])
  func `같은 네트워크의 컴퓨터 이름이 아니면 붙지 않아요`(host: String, port: UInt16) {
    #expect(ServerID(host: host, port: port) == nil)
  }
}
