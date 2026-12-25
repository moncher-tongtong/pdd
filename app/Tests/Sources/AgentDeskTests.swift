import AppKit
import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct AgentDeskTests {
  private typealias Form = Components.Schemas.AgentSettingFormDto

  private let fake: FakeServer = .init()
  private let project: ProjectDesk
  private var desk: AgentDesk { project.agentDesk }
  private let mine: AgentDesk.Place = .init(job: .build, owner: .mine)

  init() {
    project = ProjectDesk(fake)
  }

  private func shown(_ setup: AgentSetup) async throws {
    try fake.answer("getAgent", with: setup)
    await desk.setup.refresh()
  }

  private func settings() async throws -> ViewWindow {
    let window = try await ViewWindow(
      AgentSettings(project: project)
        .frame(width: 640)
        .task { [project] in await project.live.live.run() }
    )
    try await window.settle()
    return window
  }

  private func form(_ choice: AgentChoice? = nil, guide: String? = nil) -> Form {
    .init(choice: choice, guide: guide, job: .init(value1: .build))
  }

  @Test
  func `저장되기 전에 이어서 고르면 앞서 고른 것에 더해요`() async throws {
    try await shown(.fixture(mine: .init(choice: .claude(), guide: "짧게")))
    let changed = AgentSetup.fixture(mine: .init(choice: .claude("opus"), guide: "짧게"))
    try fake.answer("putMyAgent", with: changed)
    fake.whileAnswering("putMyAgent") { [fake] in
      try? fake.answer("getAgent", with: changed)
    }
    let model = Task { await desk.choose(model: "opus", at: mine) }
    let effort = Task { await desk.choose(effort: .max, at: mine) }
    _ = await (model.value, effort.value)
    #expect(try fake.received("putMyAgent", as: Form.self) == [
      form(.claude("opus"), guide: "짧게"),
      form(.claude("opus", effort: .max), guide: "짧게"),
    ])
  }

  @Test
  func `에이전트를 바꾸거나 프로젝트를 따라도 적은 글은 그대로 보내요`() async throws {
    let setup = AgentSetup.fixture(mine: .init(choice: .claude("opus"), guide: "짧게"))
    try await shown(setup)
    try fake.answer("putMyAgent", with: setup)
    await desk.choose(.codex, at: mine)
    await desk.followProject(at: mine)
    #expect(try fake.received("putMyAgent", as: Form.self) == [
      form(.init(agent: .init(value1: .codex)), guide: "짧게"),
      form(guide: "짧게"),
    ])
  }

  @Test
  func `글은 일마다 따로 적고, 저장하지 못하면 적던 글과 까닭을 그 칸에 남겨요`() async throws {
    try await shown(.fixture())
    let project = AgentDesk.Place(job: .build, owner: .project)
    let chat = AgentDesk.Place(job: .chat, owner: .project)
    desk.write("테스트 먼저", at: project)
    desk.write("짧게", at: chat)
    try fake.refuse("putAgent", because: "Mac이 꺼져 있어요.")
    await desk.keepDraft(at: project)
    #expect(desk.errands.refusals == [.guide(project): "Mac이 꺼져 있어요."])
    #expect(desk.drafts == [project: "테스트 먼저", chat: "짧게"])
    try fake.answer("putAgent", with: AgentSetup.fixture())
    await desk.keepDraft(at: project)
    #expect(try fake.received("putAgent", as: Form.self).last
      == form(.claude(), guide: "테스트 먼저"))
    #expect(desk.drafts == [chat: "짧게"])
  }

  @Test
  func `적었다가 되돌리면 고친 것으로 치지 않아서, 다른 사람이 바꾼 글이 보여요`() async throws {
    try await shown(.fixture(mine: .init(guide: "짧게")))
    desk.write("짧게요", at: mine)
    desk.write("짧게", at: mine)
    #expect(desk.drafts.isEmpty)
    try await shown(.fixture(mine: .init(guide: "길게")))
    #expect(desk.guide(at: mine) == "길게")
  }

  @Test
  func `다른 화면을 보고 온 사이에 다른 사람이 바꾼 것을 덮어쓰지 않아요`() async throws {
    try await shown(.fixture(mine: .init(choice: .claude(), guide: "짧게")))
    desk.write("길게", at: mine)
    let latest = AgentSetup.fixture(mine: .init(choice: .claude("opus"), guide: "짧게"))
    try fake.answer("getAgent", with: latest)
    try fake.answer("putMyAgent", with: latest)
    await desk.keepDraft(at: mine)
    #expect(try fake.received("putMyAgent", as: Form.self) == [form(.claude("opus"), guide: "길게")])
  }

  @Test
  func `저장하는 동안 되돌린 글은 남아서 다시 저장할 수 있어요`() async throws {
    try await shown(.fixture(mine: .init(guide: "짧게")))
    desk.write("길게", at: mine)
    try fake.answer("putMyAgent", with: AgentSetup.fixture(mine: .init(guide: "길게")))
    fake.whileAnswering("putMyAgent") { [desk, mine] in
      await desk.write("짧게", at: mine)
    }
    await desk.keepDraft(at: mine)
    #expect(desk.guide(at: mine) == "길게")
    #expect(desk.drafts == [mine: "짧게"])
  }

  @Test
  func `저장하지 못한 글을 되돌리거나 화면을 다시 열면 까닭을 지워요`() async throws {
    let setup = AgentSetup.fixture(mine: .init(guide: "짧게"))
    try await shown(setup)
    try fake.refuse("putMyAgent", because: "Mac이 꺼져 있어요.")
    desk.write("길게", at: mine)
    await desk.keepDraft(at: mine)
    desk.write("짧게", at: mine)
    #expect(desk.errands.refusals.isEmpty)
    await desk.choose(.codex, at: mine)
    #expect(!desk.errands.refusals.isEmpty)
    let window = try await settings()
    #expect(desk.errands.refusals.isEmpty)
    window.window.close()
  }

  @Test
  func `다른 일로 바꾼 뒤에 실행 취소해도 그 일의 글은 그대로예요`() async throws {
    try fake.answer("getAgent", with: AgentSetup.fixture())
    desk.job = .chat
    let window = try await settings()
    let field = try #require(window.editors.first)
    window.window.makeFirstResponder(field)
    field.insertText("질문은 하나씩", replacementRange: field.selectedRange())
    let chat = AgentDesk.Place(job: .chat, owner: .project)
    #expect(desk.drafts == [chat: "질문은 하나씩"])
    desk.job = .build
    try await window.settle()
    desk.write("테스트 먼저", at: .init(job: .build, owner: .project))
    try await window.settle()
    window.window.undoManager?.undo()
    try await window.settle()
    #expect(window.editors.first?.string == "테스트 먼저")
    window.window.close()
  }

  @Test
  func `관리자가 아니면 내 설정만 바꿀 수 있어요`() async throws {
    let setup = AgentSetup.fixture(locked: "민지 님만 바꿀 수 있어요.")
    try fake.answer("getAgent", with: setup)
    try fake.answer("putMyAgent", with: setup)
    let window = try await settings()
    #expect(window.editors.count == 1)
    let height = try #require(window.window.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -20) {
      try await window.click(CGPoint(x: 590, y: y))
    }
    #expect(fake.receivedCount(of: "putAgent") == 0)
    #expect(fake.receivedCount(of: "putMyAgent") > 0)
    window.window.close()
  }
}

extension AgentSetup {
  /// `mine`은 구현의 내 설정이에요.
  static func fixture(mine: AgentSetting = .init(), locked: String? = nil) -> Self {
    .init(
      jobs: AgentJob.allCases.map { job in
        .init(
          id: .init(value1: job),
          project: .init(choice: .claude(), options: .init(models: [], efforts: [])),
          mine: job == .build ? mine : .init(),
        )
      },
      agents: [
        .init(id: .init(value1: .claude), name: "Claude Code"),
        .init(id: .init(value1: .codex), name: "Codex"),
      ],
      locked: locked,
    )
  }
}

extension AgentChoice {
  fileprivate static func claude(
    _ model: String? = nil,
    effort: Components.Schemas.Effort? = nil,
  ) -> Self {
    .init(agent: .init(value1: .claude), model: model, effort: effort.map { .init(value1: $0) })
  }
}

extension ViewWindow {
  /// 고칠 수 있는 글의 칸이에요. 위에 있는 것부터예요.
  fileprivate var editors: [NSTextView] {
    func editors(in view: NSView) -> [NSTextView] {
      [view as? NSTextView].compactMap(\.self) + view.subviews.flatMap(editors)
    }
    return (window.contentView.map(editors) ?? []).sorted {
      $0.convert(CGPoint.zero, to: nil).y > $1.convert(CGPoint.zero, to: nil).y
    }
  }
}
