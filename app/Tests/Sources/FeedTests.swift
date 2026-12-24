import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct FeedTests {
  /// 물은 차례마다 정한 때에 답해요.
  private actor Desk {
    private var waiting: [CheckedContinuation<String, Never>] = []
    private var arrivals: [CheckedContinuation<Void, Never>] = []

    func ask() async -> String {
      await withCheckedContinuation { answer in
        waiting.append(answer)
        for arrival in arrivals {
          arrival.resume()
        }
        arrivals = []
      }
    }

    func wait(untilAsked count: Int) async {
      while waiting.count < count {
        await withCheckedContinuation { arrivals.append($0) }
      }
    }

    func answer(_ index: Int, with text: String) {
      waiting[index].resume(returning: text)
    }
  }

  private let desk: Desk = .init()

  @Test
  func `다시 받는 동안 또 받아도 먼저 부른 것이 끝나면 그 답이 보여요`() async {
    let feed = Feed([]) { [desk] in await desk.ask() }
    let first = Task { await feed.refresh() }
    await desk.wait(untilAsked: 1)
    let second = Task { await feed.refresh() }
    await desk.wait(untilAsked: 2)
    await desk.answer(0, with: "먼저")
    await first.value
    #expect(feed.value == "먼저")
    await desk.answer(1, with: "나중")
    await second.value
    #expect(feed.value == "나중")
  }

  @Test
  func `나중에 물은 답이 먼저 왔거나 그사이 고쳤으면 옛 답으로 덮지 않아요`() async {
    let feed = Feed([]) { [desk] in await desk.ask() }
    let first = Task { await feed.refresh() }
    await desk.wait(untilAsked: 1)
    let second = Task { await feed.refresh() }
    await desk.wait(untilAsked: 2)
    await desk.answer(1, with: "나중")
    await second.value
    await desk.answer(0, with: "먼저")
    await first.value
    #expect(feed.value == "나중")
    let third = Task { await feed.refresh() }
    await desk.wait(untilAsked: 3)
    feed.replace(with: "고친 것")
    await desk.answer(2, with: "고치기 전")
    await third.value
    #expect(feed.value == "고친 것")
  }

  @Test
  func `보여 주는 것만 고쳤으면 받고 있던 답이 그것을 바꿔요`() async {
    let feed = Feed([]) { [desk] in await desk.ask() }
    feed.replace(with: "받은 것")
    let next = Task { await feed.refresh() }
    await desk.wait(untilAsked: 1)
    feed.revise { "\($0)에서 뺀 것" }
    #expect(feed.value == "받은 것에서 뺀 것")
    await desk.answer(0, with: "새로 받은 것")
    await next.value
    #expect(feed.value == "새로 받은 것")
  }
}
