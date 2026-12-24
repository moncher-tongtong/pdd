import AlbumTesting
import Share
import Testing

@MainActor
struct SharingTests {
  @Test
  func `이미 나눈 사진은 다시 나누지 않아요`() {
    let sharing = Sharing(album: FakeAlbum())
    #expect(sharing.share("바다"))
    #expect(!sharing.share("바다"))
  }
}
