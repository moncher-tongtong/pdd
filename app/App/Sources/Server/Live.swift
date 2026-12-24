import Foundation
import Observation
import OpenAPIRuntime
import PDDServerApi

/// 서버가 바뀌었다고 알리는 것을 한 줄기로 받아서, 그 프로젝트의 그 주제를 보고 있는 쪽에 전해요. 한 서버에 동시에 이을 수 있는 수가 적어서 창마다 잇지 않아요.
@MainActor
@Observable
final class Live {
  enum Status: Equatable {
    case connecting
    case connected
    case lost(String)
  }

  private struct Follower {
    let topics: Set<Topic>
    /// 없으면 어느 프로젝트의 것이든 들어요.
    let project: String?
    let continuation: AsyncStream<Void>.Continuation
  }

  private(set) var status: Status = .connecting

  @ObservationIgnored private let server: Server
  @ObservationIgnored private var followers: [UUID: Follower] = [:]

  init(server: Server) {
    self.server = server
  }

  /// 끊기면 1초 뒤에 다시 이어요. 끊긴 동안 바뀐 것을 모르니 다시 이으면 모두에게 알려요.
  func run() async {
    // 로그인이 풀려 그만 이었다가 돌아오면 처음 잇는 것처럼 시작해야, 이어지기 전과 뒤에 두 번 받지 않아요.
    defer { status = .connecting }
    while !Task.isCancelled {
      do {
        let body = try await within(.seconds(10)) { [server] in
          try await server.client.getLive().ok.body.textEventStream
        }
        status = .connected
        tell { _ in true }
        for try await event in body.asDecodedServerSentEvents() where event.event == nil {
          // 앱이 모르는 주제는 앱이 보여 주지 않는 것이에요.
          let change = try? JSONDecoder().decode(
            Components.Schemas.OverviewChangeDto.self,
            from: Data((event.data ?? "").utf8),
          )
          if let change, let topic = Topic(rawValue: change.topic.value1.rawValue) {
            tell {
              $0.topics.contains(topic) && ($0.project ?? change.project) == change.project
            }
          }
        }
        throw URLError(.networkConnectionLost)
      } catch {
        if Task.isCancelled {
          return
        }
        status = .lost(error.reason)
        tell { _ in true }
      }
      do { try await Task.sleep(for: .seconds(1)) } catch { return }
    }
  }

  /// 다시 받을 때마다 알려요. 받는 동안 여러 번 바뀌면 한 번으로 묶어요. 프로젝트를 주지 않으면 어느 프로젝트의 것이든 알려요.
  func changes(of topics: Set<Topic>, in project: String? = nil) -> AsyncStream<Void> {
    let id = UUID()
    let (stream, continuation) = AsyncStream<Void>.makeStream(bufferingPolicy: .bufferingNewest(1))
    continuation.onTermination = { _ in
      Task { @MainActor in self.followers[id] = nil }
    }
    followers[id] = Follower(topics: topics, project: project, continuation: continuation)
    if status != .connecting {
      continuation.yield()
    }
    return stream
  }

  /// 들어간 워크스페이스와 프로젝트, 거기에 있는 사람이 바뀔 때마다 알려요.
  func directoryChanges() -> AsyncStream<Void> {
    changes(of: [.directory])
  }

  private func tell(_ isFollowing: (Follower) -> Bool) {
    for follower in followers.values where isFollowing(follower) {
      follower.continuation.yield()
    }
  }
}
