import Foundation
import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct LiveTests {
  private let fake: FakeServer = .init()
  private let clock: FakeClock = .init()

  private func notices(_ topics: [String]) -> Feed<[String]> {
    let fake = fake
    return Feed(Set(topics.compactMap(Topic.init(rawValue:)))) {
      try await fake.client.getTasks(query: .init(requestId: "request")).ok.body.json.map(\.id)
    }
  }

  private func project(on live: Live) -> ProjectLive {
    ProjectLive(live: live, project: FakeServer.project)
  }

  private func answer(_ ids: [String]) throws {
    try fake.answer("getTasks", with: ids.map { Components.Schemas.TaskDto.fixture(id: $0) })
  }

  private func wait(until feed: Feed<[String]>, holds ids: [String]) async {
    for await value in Observations({ feed.value }) where value == ids {
      break
    }
  }

  private func wait(until feed: Feed<[String]>, fails reason: String) async {
    for await problem in Observations({ feed.problem }) where problem == reason {
      break
    }
  }

  @Test
  func `이어지면 받고, 보고 있는 프로젝트의 주제가 바뀌었을 때만 다시 받아요`() async throws {
    let live = Live(server: fake.server)
    let feed = notices(["task"])
    try answer(["a"])
    async let _: Void = live.run()
    async let _: Void = feed.follow(project(on: live))
    await wait(until: feed, holds: ["a"])
    let count = fake.receivedCount(of: "getTasks")
    try answer(["a", "b"])
    fake.tell(.team)
    fake.tell(.task, in: "other")
    fake.tellDirectory()
    fake.tell(.task)
    await wait(until: feed, holds: ["a", "b"])
    #expect(fake.receivedCount(of: "getTasks") == count + 1)
  }

  @Test
  func `끊기면 받아 둔 것을 그대로 두고, 다시 이으면 그동안 바뀐 것을 받아요`() async throws {
    let live = Live(server: fake.server, clock: clock)
    let feed = notices(["task"])
    try answer(["a"])
    async let _: Void = live.run()
    async let _: Void = feed.follow(project(on: live))
    await wait(until: feed, holds: ["a"])
    fake.cutLive()
    for await status in Observations({ live.status }) where status != .connected {
      break
    }
    #expect(feed.value == ["a"])
    try answer(["b"])
    await clock.skip()
    await wait(until: feed, holds: ["b"])
    #expect(live.status == .connected)
  }

  @Test
  func `끊긴 뒤에는 다시 이어질 때까지 아무것도 다시 받지 않아요`() async throws {
    let live = Live(server: fake.server, clock: clock)
    let feed = notices(["task"])
    try answer(["a"])
    async let _: Void = live.run()
    async let _: Void = feed.follow(project(on: live))
    await wait(until: feed, holds: ["a"])
    fake.fail("getLive", with: URLError(.cannotConnectToHost))
    fake.cutLive()
    for _ in 1...3 {
      await clock.skip()
    }
    #expect(fake.receivedCount(of: "getTasks") == 1)
  }

  @Test
  func `처음부터 잇지 못하면 아직 받은 것이 없는 쪽이 까닭을 알아요`() async {
    let live = Live(server: fake.server, clock: clock)
    let feed = notices(["task"])
    for operation in ["getLive", "getTasks"] {
      fake.fail(operation, with: URLError(.cannotConnectToHost))
    }
    async let _: Void = feed.follow(project(on: live))
    async let _: Void = live.run()
    await wait(until: feed, fails: "서버가 꺼져 있어요.")
  }

  @Test
  func `끊기면 기다리는 시간을 늘려 가며 다시 이어요`() async throws {
    let live = Live(server: fake.server, clock: clock)
    fake.fail("getLive", with: URLError(.cannotConnectToHost))
    async let _: Void = live.run()
    for seconds in [1, 2, 4, 8, 16, 30, 30] {
      let longest = Duration.seconds(seconds)
      let wait = try #require(await clock.skip())
      #expect((longest / 2...longest).contains(wait))
    }
  }

  @Test
  func `다시 이어지면 기다리는 시간이 처음으로 돌아가요`() async throws {
    let live = Live(server: fake.server, clock: clock)
    async let _: Void = live.run()
    for _ in 1...3 {
      for await status in Observations({ live.status }) where status == .connected {
        break
      }
      fake.cutLive()
      let wait = try #require(await clock.skip())
      #expect(wait <= .seconds(1))
    }
  }

  @Test
  func `한꺼번에 끊긴 앱들이 저마다 다른 때에 다시 이어요`() async {
    fake.fail("getLive", with: URLError(.cannotConnectToHost))
    var waits = Set<Duration?>()
    for _ in 1...3 {
      let clock = FakeClock()
      let live = Live(server: fake.server, clock: clock)
      async let _: Void = live.run()
      await waits.insert(clock.skip())
    }
    #expect(waits.count > 1)
  }

  @Test
  func `앱이 오래됐다는 답을 받으면 다시 잇지 않고 알려요`() async throws {
    let live = Live(server: fake.server, clock: clock)
    let feed = notices(["task"])
    try answer(["a"])
    async let run: Void = live.run()
    async let _: Void = feed.follow(project(on: live))
    await wait(until: feed, holds: ["a"])
    let reason = "Nod 버전이 오래됐어요. 최신 버전으로 업데이트해 주세요."
    for operation in ["getLive", "getTasks"] {
      try fake.refuse(operation, status: 426, because: reason)
    }
    fake.cutLive()
    await clock.skip()
    await run
    #expect(live.status == .outdated(reason))
    await wait(until: feed, fails: reason)
  }

  @Test
  func `그만 잇다가 다시 이어도 이어졌을 때 한 번만 받아요`() async throws {
    let live = Live(server: fake.server)
    let feed = notices(["task"])
    for (count, ids) in [["a"], ["b"]].enumerated() {
      try answer(ids)
      let window = Task {
        async let run: Void = live.run()
        async let follow: Void = feed.follow(project(on: live))
        _ = await (run, follow)
      }
      while fake.receivedCount(of: "getLive") == count {
        await Task.yield()
      }
      await wait(until: feed, holds: ids)
      try answer(["next"])
      fake.tell(.task)
      await wait(until: feed, holds: ["next"])
      window.cancel()
      await window.value
      #expect(fake.receivedCount(of: "getTasks") == (count + 1) * 2)
    }
  }
}
