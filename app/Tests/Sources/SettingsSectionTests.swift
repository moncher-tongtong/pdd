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

  @Test
  func `조직은 워크스페이스 다음에 나오고, 이름만 아는 사람에게는 없어요`() {
    var directory = Directory.fixture([.fixture()])
    directory.organization = .init(value1: .init(id: "maker", title: "메이커"))
    #expect(titles(in: directory) == ["나", "Shop", "민지의 워크스페이스", "메이커", "이 Mac"])
    directory.organization?.value1.id = nil
    #expect(titles(in: directory) == ["나", "Shop", "민지의 워크스페이스", "이 Mac"])
  }
}
