public import AlbumInterface
public import Core
import Foundation

/// 앱을 끄면 비는 앨범이에요. 처음에는 기능에 든 보기 사진이 있어요.
@MainActor
public final class MemoryAlbum: Album {
  public private(set) var names: [String]

  public init() throws {
    let samples = #bundle.url(forResource: "samples", withExtension: "json")
    names = try samples
      .map { try JSONDecoder().decode([String].self, from: Data(contentsOf: $0)) } ?? []
  }

  public func add(_ name: String, events: any EventLog) {
    names.append(name)
    events.log(Event.helloSaid)
  }
}
