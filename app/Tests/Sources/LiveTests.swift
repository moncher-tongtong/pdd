import Foundation
import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct LiveTests {
  private let fake: FakeServer = .init()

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
    let live = Live(server: fake.server)
    let feed = notices(["task"])
    try answer(["a"])
    async let _: Void = live.run()
    async let _: Void = feed.follow(project(on: live))
    await wait(until: feed, holds: ["a"])
    fake.fail("getTasks", with: URLError(.cannotConnectToHost))
    fake.cutLive()
    for await problem in Observations({ feed.problem }) where problem != nil {
      break
    }
    #expect(feed.value == ["a"])
    try answer(["b"])
    await wait(until: feed, holds: ["b"])
    #expect(feed.problem == nil)
    #expect(live.status == .connected)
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
