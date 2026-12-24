import AppKit
import PDDApi
import SwiftUI
import Testing
@testable import PDD

/// 창을 가장 좁히고 사이드바를 가장 넓혀도 내용이 제자리에 들어가는지 재요. 마우스를 쓰는 Mac처럼 스크롤 막대가 늘 자리를 차지하게 두고 재요.
@MainActor
struct NarrowWindowTests {
  /// 재 볼 화면이에요.
  struct Scene: CustomTestStringConvertible, Sendable {
    let testDescription: String
    /// 떠서 서버에 묻는 것이에요. 받은 뒤의 모습을 재요.
    let asks: [String]
    let open: @MainActor @Sendable (WindowDesk) -> Void

    init(
      _ name: String,
      asks: [String] = [],
      open: @escaping @MainActor @Sendable (WindowDesk) -> Void,
    ) {
      testDescription = name
      self.asks = asks
      self.open = open
    }
  }

  private nonisolated static let scenes: [Scene] = [
    Scene("고른 것이 없는 결정할 일") { $0.desk.select(nil) },
    Scene("아이디어 목록") { $0.go(to: .ideas) },
    Scene("아이디어") { $0.open("a", on: .ideas) },
    Scene("PRD 목록") { $0.go(to: .requests) },
    Scene("PRD", asks: ["getPrd"]) { $0.openRequest("a", showing: .prd) },
    Scene("PRD 고치기", asks: ["getPrd"]) {
      $0.project.requestDesk.prd(of: "a").editing = PrdEditing(prd)
      $0.openRequest("a", showing: .prd)
    },
    Scene("구현 과정", asks: ["getBuild", "getBuildSteps"]) { $0.openRequest("a", showing: .steps) },
    Scene("변경", asks: ["getBuild", "getBuildChanges"]) { $0.openRequest("a", showing: .changes) },
    Scene("기능") { $0.go(to: .features) },
    Scene("기능 맵") { $0.open("a", on: .map) },
  ] + SettingsSection.groups(isHost: true).flatMap(\.sections).map { section in
    Scene("설정의 \(section.title)") { $0.open(section.rawValue, on: .settings) }
  }

  private nonisolated static let prd: RequestPrd = .init(
    state: .init(value1: .open),
    prd: .init(value1: .init(
      can: "사용자가 인사말의 글자 크기를 고를 수 있어요.",
      hypothesis: "글자가 작아 불편하던 사용자가 인사를 더 자주 눌러 볼 거예요.",
      screens: [.init(label: "글자 크기 고르기", place: "환영 화면", states: ["고른 것에 체크"])],
      excluded: ["시스템 글자 크기 따라가기"],
      events: ["글자 크기를 골라요."],
      decided: [.init(question: "몇 가지로 나눌까요?", answer: "세 가지로 나눠요.")],
      open: [],
      rules: [.init(
        id: "a",
        text: "가장 큰 크기에서도 글자가 잘리지 않아요.",
        check: .init(value1: .screen),
      )],
      asks: [],
    )),
    version: 1,
    left: ["글자 크기마다 붙일 이름"],
    waiting: ["모든 버튼의 색을 초록으로 바꿀까요?"],
  )

  private let fake: FakeServer = .init()
  private let session: Session
  private let window: WindowDesk

  init() async throws {
    UserDefaults.standard.register(defaults: ["AppleShowScrollBars": "Always"])
    session = Session(server: fake.server)
    window = WindowDesk(fake, live: session.live)
    try answerLists()
    try answerRequest()
    await window.desk.queue.refresh()
    await window.project.ideas.refresh()
    await window.project.requests.refresh()
    await window.project.team.refresh()
    await window.project.map.feed.refresh()
    window.desk.selectFirstIfNeeded()
  }

  private func answerLists() throws {
    var ask = Components.Schemas.TaskDto.fixture(ask: .init(
      id: "a",
      question: "모든 버튼의 색을 초록으로 바꿀까요?",
      why: "모든 화면의 버튼에 걸려서 디자인이 정해야 해요.",
      suggestion: "주요 버튼만 바꿔요.",
    ))
    ask.prd = Self.prd.prd.map { .init(value1: $0.value1) }
    try fake.answer("getTasks", with: [ask])
    try fake.answer("getIdeas", with: [IdeaGroup.fixture([.fixture(
      opinions: [.init(text: "달력처럼 보여 줘요.", id: 0, author: "하린", createdAt: 0, dropped: false)],
      actions: [.confirm, .opine, .leave].map { .init(kind: .init(value1: $0)) },
    )])])
    try fake.answer("getMap", with: Charted(
      problems: [],
      map: .init(value1: .fixture(features: ["a", "b"])),
    ))
    try fake.answer("getTeam", with: Team(
      roles: [.init(label: "디자인", id: "design")],
      members: [.init(roles: ["design"], name: "민지", id: "a", email: "minji@example.com")],
      policies: [.init(
        label: "디자인",
        when: "모든 화면에 걸리는 색을 바꾸는 것",
        needs: [.init(role: "design", count: 1)],
        id: "a",
      )],
      ideaQuorum: 2,
      me: "a",
      short: ["컨펌하려면 참여자 2명이 모여야 하는데 사람이 1명이에요."],
    ))
  }

  private func answerRequest() throws {
    try fake.answer("getStatuses", with: [RequestGroup.fixture([.fixture(
      phase: .built,
      actions: [.edit, .deploy, .leave, .merge, .remove],
    )])])
    try fake.answer("getPrd", with: Self.prd)
    try fake.answer("getBuild", with: RequestBuild(
      state: .init(value1: .built),
      cancelable: false,
      branch: "request/a",
    ))
    try fake.answer("getBuildSteps", with: [Components.Schemas.BuildStepDto(
      at: 0,
      kind: .init(value1: .edit),
      text: "Features/Greeting/Sources/GreetingPicker.swift",
      detail: "+import SwiftUI",
    )])
    try fake.answer("getBuildChanges", with: Components.Schemas.BuildChangesDto(
      count: 1,
      added: 1,
      removed: 0,
      files: [.init(
        path: "Features/Greeting/Sources/GreetingPicker.swift",
        kind: .init(value1: .added),
        added: 1,
        removed: 0,
        patch: "@@ -0,0 +1 @@\n+import SwiftUI",
      )],
    ))
  }

  /// `offered`만큼의 폭을 받은 화면이 실제로 차지하는 폭과, 높이를 다 받지 못해서 글자가 잘린 칸의 글이에요. 내용이 줄지 못하면 받은 폭보다 넓어요.
  private func measure(
    _ view: some View,
    offered: Double,
    after asks: [String] = [],
  ) async throws -> (width: Double, cut: [String]) {
    let live = Task { await session.live.run() }
    defer { live.cancel() }
    let notifier = Notifier(defaults: try #require(UserDefaults(suiteName: "NarrowWindowTests")))
    let controller = NSHostingController(rootView: view.environment(notifier))
    let window = NSWindow(contentViewController: controller)
    window.isReleasedWhenClosed = false
    window.setContentSize(CGSize(width: offered, height: 560))
    window.layoutIfNeeded()
    for operation in asks {
      while fake.receivedCount(of: operation) == 0 {
        try await Task.sleep(for: .milliseconds(10))
      }
    }
    // 받은 것이 화면에 놓일 때까지 기다려요.
    try await Task.sleep(for: .milliseconds(50))
    let width = controller.sizeThatFits(in: CGSize(width: offered, height: 560)).width
    // macOS 27은 글자의 폭을 반 포인트까지 재서, 딱 맞는 화면도 반 포인트 넓게 나와요.
    return (width.rounded(.down), cut(in: controller.view))
  }

  private func cut(in view: NSView) -> [String] {
    let field = view as? NSTextField
    let isCut = field.map { $0.frame.height < $0.intrinsicContentSize.height } ?? false
    return (isCut ? [field?.stringValue ?? ""] : []) + view.subviews.flatMap(cut)
  }

  @Test(.timeLimit(.minutes(1)), arguments: scenes)
  func `창을 가장 좁혀도 화면이 옆으로 넘치거나 글자가 잘리지 않아요`(scene: Scene) async throws {
    // 대화가 속성보다 넓어서, 펼쳐 두면 본문이 가장 좁아요.
    window.project.requestDesk.panel.show(.chat)
    scene.open(window)
    let page = PageView(
      spot: window.trail.current,
      session: session,
      window: window,
    )
    .environment(\.nearbyHost, OpenHost())
    // 창의 최소 폭 900에서 사이드바의 최대 폭 320을 뺀 폭이에요.
    let (width, cut) = try await measure(page, offered: 580, after: scene.asks)
    #expect(width <= 580)
    #expect(cut == [])
  }

  /// 폭을 정해 두고 놓는 칸은 내용이 넘쳐도 화면의 폭이 그대로라 따로 재요.
  @Test
  func `결정의 본문과 오른쪽 칸의 내용도 제 폭을 넘지 않아요`() async throws {
    let decision = try #require(window.desk.current)
    let detail = DecisionDetail(decision: decision, window: window, project: window.project)
    #expect(try await measure(detail, offered: 280).width <= 280)
    let ofDecision = DecisionProperties(decision: decision, window: window, project: window.project)
    #expect(try await measure(ofDecision, offered: 280).width <= 280)
    let idea = try #require(window.project.ideas.value?.first?.ideas.first)
    let ofIdea = IdeaProperties(idea: idea, window: window, project: window.project)
    #expect(try await measure(ofIdea, offered: 280).width <= 280)
    let request = try #require(window.project.request("a"))
    let ofRequest = RequestProperties(request: request, window: window, project: window.project)
    #expect(try await measure(ofRequest, offered: 280).width <= 280)
  }
}

@Observable
private final class OpenHost: NearbyHost {
  let isOpenNearby = true
  let isUp = true
  let isHiddenNearby = true
  let workCount = 0
  let nearbyAddresses = ["http://minji-macbook-pro.local:52431", "http://192.168.100.123:52431"]

  func open(nearby _: Bool) {}
}
