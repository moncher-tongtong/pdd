import Foundation
import Observation
import OpenAPIRuntime
import PDDApi

/// 결정할 일의 목록과, 내가 보낸 결정이 어디까지 갔는지를 들고 있어요.
@MainActor
@Observable
final class DecisionQueue {
  struct Sending: Equatable {
    let id: Decision.ID
    let ballot: Ballot
  }

  struct Refusal: Equatable {
    let id: Decision.ID
    let reason: String
  }

  /// 아직 한 번도 받지 못했으면 없어요.
  private(set) var decisions: [Decision]?
  /// 목록을 받지 못하고 있는 까닭이에요. 앞서 받은 목록은 그대로 둬요.
  private(set) var problem: String?
  private(set) var sending: Sending?
  /// 마지막으로 보낸 결정을 서버가 받지 않은 까닭이에요.
  private(set) var refusal: Refusal?

  @ObservationIgnored private let source: any DecisionSource
  @ObservationIgnored private var sentCount = 0

  init(source: any DecisionSource) {
    self.source = source
  }

  var waiting: [Decision] {
    decisions?.filter { $0.state == .waiting } ?? []
  }

  var closed: [Decision] {
    decisions?.filter { $0.state != .waiting } ?? []
  }

  var mineCount: Int {
    decisions?.count(where: \.mine) ?? 0
  }

  func decision(_ id: Decision.ID) -> Decision? {
    decisions?.first { $0.id == id }
  }

  /// 에이전트가 언제 올릴지 몰라서 화면이 떠 있는 동안 계속 다시 받아요.
  func watch() async {
    while !Task.isCancelled {
      await refresh()
      do { try await Task.sleep(for: .seconds(3)) } catch { return }
    }
  }

  func refresh() async {
    let sentBefore = sentCount
    do {
      let received = try await source.decisions()
      // 기다리는 동안 결정을 보냈으면 그 전의 목록이라 버려요.
      guard sentCount == sentBefore, sending == nil else { return }
      if decisions != received {
        decisions = received
      }
      problem = nil
    } catch {
      if !Task.isCancelled {
        problem = Self.reason(error)
      }
    }
  }

  func send(_ ballot: Ballot, to id: Decision.ID) async {
    sending = Sending(id: id, ballot: ballot)
    refusal = nil
    do {
      let decided = try await source.send(ballot, to: id)
      decisions = decisions?.map { $0.id == id ? decided : $0 }
    } catch {
      refusal = Refusal(id: id, reason: Self.reason(error))
    }
    sentCount += 1
    sending = nil
  }

  private static func reason(_ error: any Error) -> String {
    let cause = (error as? ClientError)?.underlyingError ?? error
    return switch cause {
    case is URLError: "서버에 연결하지 못했어요. 서버가 켜져 있는지, 설정의 주소가 맞는지 봐요."
    case is DecodingError: "앱과 서버의 버전이 맞지 않아요."
    default: cause.localizedDescription
    }
  }
}
