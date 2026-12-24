import PDDServerApi
import Testing
@testable import PDD

struct SettingsSectionTests {
  private let place: WindowPlace = .init(project: "shop")

  private func titles(in directory: Directory) -> [String] {
    SettingsSection.groups(at: place, in: directory).map(\.title)
  }

  @Test
  func `설정을 나, 프로젝트, 워크스페이스로 나누고, 손님이면 워크스페이스가 없어요`() {
    #expect(titles(in: .fixture([.fixture()])) == ["나", "Shop", "워크스페이스 · 민지의 워크스페이스"])
    #expect(titles(in: .fixture([.fixture()], guest: true)) == ["나", "Shop"])
  }

  @Test
  func `관리하는 조직마다 묶음이 하나씩 워크스페이스 다음에 나오고, 관리하지 않는 조직은 없어요`() {
    let directory = Directory(organizations: [
      .fixture(manages: true, workspaces: [.fixture([.fixture()])]),
      .fixture(id: "guild", title: "길드", workspaces: [.fixture(id: "b")]),
      .fixture(id: "lab", title: "연구소", manages: true, workspaces: [.fixture(id: "c")]),
    ])
    #expect(titles(in: directory) == [
      "나",
      "Shop",
      "워크스페이스 · 민지의 워크스페이스",
      "조직 · 메이커",
      "조직 · 연구소",
    ])
    let sections = SettingsSection.groups(at: place, in: directory).flatMap(\.sections)
    #expect(Set(sections.map(\.id)).count == sections.count)
  }
}
