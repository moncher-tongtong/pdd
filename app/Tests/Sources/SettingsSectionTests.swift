import PDDServerApi
import Testing
@testable import PDD

struct SettingsSectionTests {
  private func titles(in directory: Directory) -> [String] {
    SettingsSection.groups(of: "shop", in: directory, isHost: true).map(\.title)
  }

  @Test
  func `설정을 나, 프로젝트, 워크스페이스, 이 Mac으로 나누고, 손님이면 워크스페이스가 없어요`() {
    #expect(titles(in: .fixture([.fixture()])) == ["나", "Shop", "민지의 워크스페이스", "이 Mac"])
    #expect(titles(in: .fixture([.fixture()], guest: true)) == ["나", "Shop", "이 Mac"])
  }
}
