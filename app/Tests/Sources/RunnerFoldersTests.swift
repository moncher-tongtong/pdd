import Foundation
import PDDServerApi
import Testing
@testable import PDD

/// 고른 폴더를 이 Mac에 잇고 끊어요. 러너는 켜지 않아요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
final class RunnerFoldersTests {
  private static let mac = "11111111-2222-4333-8444-555555555555"

  private let name = "RunnerFoldersTests-\(UUID())"
  private let defaults: UserDefaults
  private let fake: FakeServer = .init()
  private let session: Session
  private let folders: RunnerFolders

  init() async throws {
    defaults = try #require(UserDefaults(suiteName: name))
    defaults.set(Self.mac, forKey: "mac")
    session = Session(server: fake.server)
    folders = RunnerFolders(defaults: defaults)
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    try fake.answer("putRunner", with: Components.Schemas.RunnerPassDto(token: "열쇠"))
    try fake.answer("deleteProjectRunner", status: 204, with: "")
    await session.enter()
  }

  isolated deinit {
    defaults.removePersistentDomain(forName: name)
  }

  private func runner(_ program: [String] = []) -> Runner {
    Runner(session: session, folders: folders, name: "작업실 Mac", program: program, shell: [])
  }

  private func show(_ projects: [Components.Schemas.ProjectDto]) async throws {
    try fake.answer("getDirectory", with: Directory.fixture(projects))
    await session.directory.refresh()
  }

  @Test
  func `이 Mac의 id는 처음 쓸 때 만들어서 앱을 다시 켜도 그대로예요`() {
    defaults.removeObject(forKey: "mac")
    let first = RunnerFolders(defaults: defaults).mac
    #expect(UUID(uuidString: first) != nil)
    #expect(RunnerFolders(defaults: defaults).mac == first)
  }

  @Test
  func `이은 폴더는 사람마다 따로 남고, 앱을 다시 켜도 그대로예요`() {
    folders.link("/tmp/Shop", to: "shop", by: "minji")
    folders.link("/tmp/Cafe", to: "cafe", by: "harin")
    let next = RunnerFolders(defaults: defaults)
    #expect(next.linked(by: "minji") == ["shop": "/tmp/Shop"])
    #expect(next.linked(by: "harin") == ["cafe": "/tmp/Cafe"])
    next.unlink("shop", by: "minji")
    #expect(RunnerFolders(defaults: defaults).linked(by: "minji").isEmpty)
  }

  @Test
  func `고른 폴더에서 앱의 저장소를 찾고, 앱의 폴더가 아니면 러너의 말을 그대로 보여 줘요`() async throws {
    let program = try FakeProgram(#"""
      [ "$2" = "/tmp/Shop's/" ] && echo '{"folder":"/tmp/Shop","name":"Shop"}' \
        || echo '{"problem":"PDD로 만드는 앱의 폴더가 아니에요."}'
      """#)
    let runner = runner(program.words)
    #expect(try await runner.look(at: URL(filePath: "/tmp/Shop's/", directoryHint: .isDirectory))
      == AppFolder(folder: "/tmp/Shop", name: "Shop"))
    let refusal = await #expect(throws: ServerRefusal.self) {
      try await runner.look(at: URL(filePath: "/tmp"))
    }
    #expect(refusal?.errorDescription == "PDD로 만드는 앱의 폴더가 아니에요.")
    try program.remove()
  }

  @Test
  func `연결을 끊으면 서버에 알린 뒤에 폴더를 잊고, 일하고 있어서 받지 않으면 그대로 둬요`() async throws {
    try await show([.fixture(mac: .fixture(id: Self.mac))])
    folders.link("/tmp/Shop", to: "shop", by: "minji")
    try fake.refuse("deleteProjectRunner", status: 409, because: "일하고 있어서 끊을 수 없어요.")
    let refusal = await #expect(throws: (any Error).self) { try await runner().unlink("shop") }
    #expect(refusal?.reason == "일하고 있어서 끊을 수 없어요.")
    #expect(runner().linked.map(\.folder) == ["/tmp/Shop"])
    try fake.answer("deleteProjectRunner", status: 204, with: "")
    try await runner().unlink("shop")
    #expect(runner().linked.isEmpty)
  }

  @Test
  func `내가 시킨 일만 하던 Mac의 연결을 끊으면 프로젝트의 Mac은 그대로 둬요`() async throws {
    let project = Components.Schemas.ProjectDto.fixture(
      mac: .fixture(id: "other", mine: false),
      individual: true,
      myMac: .fixture(id: Self.mac),
    )
    try await show([project])
    try fake.answer("deleteMyRunner", status: 204, with: "")
    folders.link("/tmp/Shop", to: "shop", by: "minji")
    #expect(runner().served == ["shop": "/tmp/Shop"])
    try await runner().unlink("shop")
    #expect(runner().linked.isEmpty)
    #expect(fake.receivedCount(of: "deleteMyRunner") == 1)
    #expect(fake.receivedCount(of: "deleteProjectRunner") == 0)
  }

  @Test
  func `이제 관리하지 않는 프로젝트여도 이 Mac에서는 끊을 수 있어요`() async throws {
    try await show([.fixture(mac: .fixture(id: Self.mac))])
    folders.link("/tmp/Shop", to: "shop", by: "minji")
    try fake.refuse("deleteProjectRunner", status: 403, because: "관리자만 끊을 수 있어요.")
    try await runner().unlink("shop")
    #expect(runner().linked.isEmpty)
  }

  @Test
  func `다른 Mac에 이은 프로젝트나 볼 수 없는 프로젝트를 끊으면 이 Mac의 폴더만 잊어요`() async throws {
    try await show([.fixture(mac: .fixture(id: "other"))])
    folders.link("/tmp/Shop", to: "shop", by: "minji")
    folders.link("/tmp/Gone", to: "gone", by: "minji")
    #expect(runner().linked.map(\.project?.name) == ["Shop", nil])
    try await runner().unlink("shop")
    try await runner().unlink("gone")
    #expect(runner().linked.isEmpty)
    #expect(fake.receivedCount(of: "deleteProjectRunner") == 0)
  }
}
