import Foundation
import Network
import Testing
@testable import PDD

struct NearbyProjectTests {
  private func found(_ record: [String: String]) -> NearbyProject? {
    NearbyProject(service: "Shop (민지의 Mac)", record: NWTXTRecord(record))
  }

  @Test
  func `알린 프로젝트와 Mac의 이름을 보여 줘요`() throws {
    let project = try #require(found(["project": "Shop", "mac": "민지의 Mac", "origin": "다른 앱"]))
    #expect(project.name == "Shop")
    #expect(project.mac == "민지의 Mac")
  }

  @Test
  func `스스로 알린 것과 프로젝트를 알리지 않은 것은 보여 주지 않아요`() {
    #expect(found(["project": "Shop", "mac": "이 Mac", "origin": NearbyProject.origin]) == nil)
    #expect(found(["mac": "민지의 Mac"]) == nil)
    #expect(found(["project": " \n\u{200B}"]) == nil)
  }

  @Test
  func `줄을 바꾸거나 글자의 방향을 뒤집는 글자는 빼고 보여 줘요`() {
    let project = found(["project": "Shop\n\u{202E}gpj.exe", "mac": "민지의\u{2028} Mac\u{0}"])
    #expect(project?.name == "Shopgpj.exe")
    #expect(project?.mac == "민지의 Mac")
  }

  @Test(arguments: [
    ("minji.local.", "http://minji.local:3000"),
    ("Mac-2.local", "http://Mac-2.local:3000")
  ])
  func `같은 네트워크의 컴퓨터 이름이면 그 서버로 가요`(host: String, url: String) {
    #expect(Project(host: host, port: 3000)?.rawValue == url)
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
    #expect(Project(host: host, port: port) == nil)
  }
}
