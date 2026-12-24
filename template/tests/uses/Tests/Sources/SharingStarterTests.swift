import Testing
@testable import Shop

@MainActor
struct SharingStarterTests {
  @Test
  func `앨범을 나눠요`() throws {
    try SharingStarter().start()
  }
}
