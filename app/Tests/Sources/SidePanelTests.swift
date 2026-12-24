import Testing
@testable import PDD

@MainActor
struct SidePanelTests {
  @Test
  func `펼친 것을 다시 고르면 접고 다른 것을 고르면 바꿔서 펼쳐요`() {
    let panel = SidePanel()
    panel.toggle(.chat)
    #expect(panel.isShowing(.chat))
    panel.toggle(.chat)
    #expect(!panel.isOpen)
    panel.toggle(.properties)
    #expect(panel.isShowing(.properties))
  }
}
