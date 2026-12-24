import Album
import Core
import Testing

@MainActor
struct MemoryAlbumTests {
  @Test
  func `담은 사진은 기능에 든 보기 사진 뒤에 남아요`() throws {
    let album = try MemoryAlbum()
    album.add("산", events: ConsoleEventLog())
    #expect(album.names == ["바다", "산"])
  }
}
