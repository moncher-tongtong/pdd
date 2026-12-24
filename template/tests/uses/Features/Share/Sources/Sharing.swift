public import AlbumInterface
import Core

/// 앨범에 없는 사진만 나눠요.
@MainActor
public struct Sharing {
  private let album: any Album

  public init(album: any Album) {
    self.album = album
  }

  public func share(_ name: String) -> Bool {
    guard !album.names.contains(name) else { return false }
    album.add(name, events: ConsoleEventLog())
    return true
  }
}
