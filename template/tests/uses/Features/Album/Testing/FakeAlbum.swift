public import AlbumInterface
public import Core

/// 이벤트를 남기지 않는 앨범이에요.
@MainActor
public final class FakeAlbum: Album {
  public private(set) var names: [String] = []

  public init() {}

  public func add(_ name: String, events _: any EventLog) {
    names.append(name)
  }
}
