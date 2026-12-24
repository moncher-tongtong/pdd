import AppKit
import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct DecisionListTests {
  @Test(arguments: [true, false])
  func `프로젝트를 여럿 오갈 때만 줄마다 어느 프로젝트의 결정인지 적어요`(isSpread: Bool) async throws {
    let fake = FakeServer()
    try fake.answer(tasks: [.fixture()], and: ["cafe": [.fixture(label: "메뉴 늘리기")]])
    let cafe = Components.Schemas.ProjectDto.fixture(id: "cafe", name: "Cafe")
    let window = WindowDesk(fake, workspace: .fixture(isSpread ? [.fixture(), cafe] : [cafe]))
    await window.desk.queue.list.refresh()
    let defaults = try #require(UserDefaults(suiteName: "DecisionListTests"))
    let list = DecisionList(window: window).appEnvironment(defaults, session: window.session)
    let rows = try await ViewWindow(list).spoken()
    let row = try #require(rows.first { $0.contains("메뉴 늘리기") })
    #expect(row.contains("Cafe") == isSpread)
  }
}
