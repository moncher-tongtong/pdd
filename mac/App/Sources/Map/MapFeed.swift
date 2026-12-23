import Observation

/// 마지막으로 받은 맵이에요. 서버가 바뀌었다고 알릴 때마다 다시 받아요.
@MainActor
@Observable
final class MapFeed {
  /// 아직 한 번도 받지 못했으면 없어요.
  private(set) var charted: Charted?
  /// 맵을 받지 못하고 있는 까닭이에요. 앞서 받은 맵은 그대로 둬요.
  private(set) var problem: String?

  @ObservationIgnored private let source: any MapSource

  init(source: any MapSource) {
    self.source = source
  }

  /// 끊기면 3초 뒤에 다시 이어요.
  func follow() async {
    while !Task.isCancelled {
      do {
        for try await _ in source.changes() {
          charted = try await source.charted()
          problem = nil
        }
      } catch {
        problem = error.reason
      }
      do { try await Task.sleep(for: .seconds(3)) } catch { return }
    }
  }
}
