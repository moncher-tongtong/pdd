import Foundation
import Observation
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct LocalServerTests {
  private func server(running script: String) -> LocalServer {
    LocalServer(
      folder: URL.temporaryDirectory,
      command: { ["/bin/sh", "-c", script, "server", "\($0)"] },
      patience: .milliseconds(500),
    )
  }

  @Test
  func `셸 설정이 앞에 다른 말을 찍어도 서버가 알린 주소를 찾고, 다시 띄울 때 같은 포트를 써요`() async {
    let server = server(running: """
      echo 안녕하세요; [ $1 = 0 ] && port=4321 || port=$(($1 + 1))
      echo "{\\"pdd\\":\\"http://127.0.0.1:$port\\"}"; exit 1
      """)
    async let _: Void = server.run()
    var ports = [Int]()
    for await url in Observations({ server.url }) {
      ports += [url?.port].compactMap(\.self)
      if ports.count == 2 {
        break
      }
    }
    #expect(ports == [4321, 4322])
  }

  @Test
  func `이어서 세 번 꺼지면 그만 띄우고 서버가 남긴 말을 보여 줘요`() async {
    let server = server(running: "echo node를 찾지 못했어요 >&2; exit 1")
    await server.run()
    #expect(server.problem == "node를 찾지 못했어요")
    #expect(server.url == nil)
  }

  @Test
  func `셸이 멈춰서 서버가 뜨지 않으면 끄고 알려요`() async {
    let server = server(running: "trap '' TERM; echo 기다려요; sleep 30 & wait")
    await server.run()
    #expect(server.problem == "기다려요\n서버가 뜨지 않아서 껐어요.")
  }
}
