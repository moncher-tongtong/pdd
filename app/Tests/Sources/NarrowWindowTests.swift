import AppKit
import Foundation
import Observation
import PDDApi
import PDDServerApi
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
    Scene("보고 합칠 결정", asks: ["getBuild", "getBuildShot"]) { $0.open(.init("merge")) },
    Scene("멈춘 구현의 결정", asks: ["getTask"]) { $0.open(.init("build")) },
    Scene("아이디어 목록") { $0.go(to: .ideas) },
    Scene("아이디어") { $0.open("a", on: .ideas) },
    Scene("PRD 목록") { $0.go(to: .requests) },
    Scene("PRD", asks: ["getPrd", "getRecords"]) { $0.openRequest("a", showing: .prd) },
    Scene("PRD 고치기", asks: ["getPrd"]) {
      $0.project.requestDesk.prd(of: "a").editing = PrdEditing(prd)
      $0.openRequest("a", showing: .prd)
    },
    Scene("구현 과정", asks: ["getBuild", "getBuildSteps"]) { $0.openRequest("a", showing: .steps) },
    Scene("바뀐 코드", asks: ["getBuild", "getBuildChanges"]) { $0.openRequest("a", showing: .changes)
    },
    Scene("배포") {
      $0.project.release.replace(with: release)
      $0.go(to: .release)
    },
    Scene("기능") { $0.go(to: .features) },
    Scene("기능 맵") { $0.open("a", on: .map) },
  ] + sections.map { section in
    Scene("설정의 \(section.title)", asks: asks[section].map { [$0] } ?? []) {
      $0.open(section.id, on: .settings)
    }
  }

  private nonisolated static let sections = SettingsSection.groups(
    at: WindowPlace(project: FakeServer.project),
    in: .organized,
  )
  .flatMap(\.sections)

  private nonisolated static let asks: [SettingsSection: String] = [
    .people: "getPeople",
    .release: "getReleaseSetting",
    .workspace: "getWorkspace",
    .members: "getWorkspace",
    .organization("maker"): "getOrganization",
    .everyone("maker"): "getOrganization",
  ]

  private nonisolated static let release: Release = .init(
    current: .init(value1: .init(
      name: "1.3.0 버전",
      text: "스토어에 입력한 정보가 반려됐어요. App Store Connect에서 수정한 뒤 다시 제출해 주세요.",
      stuck: true,
      since: 0,
      features: [.init(requestId: "a", label: "인사말의 글자 크기를 세 가지 가운데 고르기", carried: true)],
      locked: "이 배포에 들어 있는 기능의 참여자와 관리자만 다시 배포할 수 있어요.",
    )),
    queue: [.init(
      requestId: "b",
      label: "인사말의 글자 크기를 세 가지 가운데 고르기",
      at: 0,
      locked: "참여자만 배포 대기를 취소할 수 있어요.",
    )],
    queueNote: "배포하지 못한 1.3.0 버전을 다시 제출할 때 함께 제출해요.",
    past: [.init(name: "1.2.0 버전", at: 0, features: [])],
    store: .init(value1: .init(
      at: 0,
      text: "1.3.0 정보 반려됨",
      problem: "App Store Connect에 연결하지 못했어요.",
    )),
  )

  private nonisolated static let records: [RequestRecord] = [
    .init(name: "민지", roles: [], deed: "아이디어를 컨펌했어요", createdAt: 0),
    .init(
      name: "디자인을 맡은 하린",
      roles: ["CEO", "CTO", "CFO"],
      deed: "질문에 답했어요",
      createdAt: 60,
      question: "글자 크기를 바꾸는 기능을 무료로 줄까요, 유료 사용자에게만 줄까요?",
      note: "유료 사용자에게만 줘요.",
      outdated: "나중에 결정을 바꿨어요.",
    ),
    .init(
      name: "디자인을 맡은 하린",
      roles: ["CEO", "CTO", "CFO"],
      deed: "질문에 답했어요",
      createdAt: 120,
      question: "글자 크기를 바꾸는 기능을 무료로 줄까요, 유료 사용자에게만 줄까요?",
      note: "모두에게 무료로 줘요.",
    ),
    .init(name: "민지", roles: ["기획"], deed: "PRD를 확정했어요", createdAt: 180),
    .init(name: "민지", roles: ["기획"], deed: "main에 합치기로 했어요", createdAt: 240),
  ]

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
      answered: [.init(question: "모든 버튼의 색을 초록으로 바꿀까요?", answer: "주요 버튼만 바꿔요.")],
    )),
    version: 1,
    left: ["글자 크기마다 붙일 이름"],
    waiting: ["모든 버튼의 색을 초록으로 바꿀까요?"],
  )

  private nonisolated static let app: AppFolder = .init(
    folder: "/tmp/여러 앱을 함께 만드는 사람들의 저장소를 모아 둔 폴더/동네 가게를 찾는 앱",
    name: "동네 가게를 찾는 앱",
  )

  private let fake: FakeServer = .init()
  private let session: Session
  private let window: WindowDesk
  private let runner: Runner

  init() async throws {
    UserDefaults.standard.register(defaults: ["AppleShowScrollBars": "Always"])
    session = Session(server: fake.server)
    window = WindowDesk(fake, session: session)
    let defaults = try #require(UserDefaults(suiteName: "NarrowWindowTests"))
    // `.organized`의 프로젝트를 맡은 Mac이에요.
    defaults.set("mac", forKey: "mac")
    runner = Runner(
      session: session,
      folders: RunnerFolders(defaults: defaults),
      program: ["/none/이 Mac의 셸이 찾지 못하는 긴 이름의 폴더에 있는 러너"],
      shell: ["/bin/sh", "-c"],
    )
    runner.folders.link(Self.app.folder, to: FakeServer.project, by: "minji")
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    await session.enter()
    try answerLists()
    try answerRequest()
    try answerPeople()
    await session.directory.refresh()
    await window.desk.queue.list.refresh()
    await window.project.ideas.refresh()
    await window.project.requests.refresh()
    await window.project.team.refresh()
    await window.project.map.feed.refresh()
    window.desk.settle()
    try await window.desk.queue.feed(of: #require(window.desk.selection)).refresh()
  }

  private func answerLists() throws {
    let ask = Components.Schemas.TaskDto.fixture(
      ask: .init(
        id: "a",
        question: "모든 버튼의 색을 초록으로 바꿀까요?",
        why: "모든 화면의 버튼에 걸려서 디자인이 정해야 해요.",
        suggestion: "주요 버튼만 바꿔요.",
      ),
      prd: Self.prd.prd?.value1,
    )
    let held = Components.Schemas.TaskDto.fixture(
      id: "merge",
      kind: .merge,
      requestId: "a",
      reason: "사람이 화면에서 확인할 규칙이 남아 있어요. 구현 결과를 확인하고 합쳐 주세요.",
      toSee: [.init(id: "largest", text: "가장 큰 크기에서도 글자가 잘리지 않아요.")],
    )
    let stopped = Components.Schemas.TaskDto.fixture(
      id: "build",
      kind: .build,
      requestId: "a",
      reason: "앱의 검사에 걸렸어요.\nTests/Sources/GreetingPickerTests.swift:12:5: error: Expectation failed",
    )
    try fake.answer(tasks: [ask, held, stopped], problem: "불러오지 못해서 빠진 프로젝트가 있어요: 동네 카페의 주문 앱")
    try fake.answer("getIdeas", with: [IdeaGroup.fixture([.fixture(
      opinions: [.init(text: "달력처럼 보여 줘요.", id: 0, author: "하린", createdAt: 0, dropped: false)],
      actions: [.confirm, .opine, .leave].map { .init(kind: .init(value1: $0)) },
    )])])
    try fake.answer("getMap", with: Charted(
      problems: [],
      map: .init(value1: .fixture(features: ["a", "b"])),
    ))
    try fake.answer("getTeam", with: Team(
      roles: [.init(label: "디자인", id: "design", holders: ["민지"], byOrganization: false)],
      members: [.init(
        id: "a",
        name: "민지",
        login: "minji",
        roles: ["design"],
        manages: true,
      )],
      policies: [.init(
        label: "디자인",
        when: "모든 화면에 걸리는 색을 바꾸는 것",
        needs: [.init(role: "design", count: 1)],
        id: "a",
      )],
      ideaQuorum: 2,
      me: "a",
      short: ["컨펌하려면 참여자 2명이 모여야 하는데 이 프로젝트에 있는 사람은 1명이에요."],
    ))
  }

  private func answerPeople() throws {
    try fake.answer("getDirectory", with: Directory.organized)
    try fake.answer("getWorkspace", with: Workspace.crowded)
    try fake.answer("getOrganization", with: Organization.crowded)
    try fake.answer("getReleaseSetting", with: ReleaseSetting(
      issuer: "69a6de70-0000-47e3-e053-5b8c7c11a4d1",
      key: "ABCDE12345",
      app: .init(value1: .init(id: "1", name: "인사말을 골라 보내는 앱")),
      notes: "쓰기 편하게 다듬었어요.",
      exempt: true,
      apps: [.init(id: "1", name: "인사말을 골라 보내는 앱")],
    ))
    try fake.answer("getPeople", with: TeamPeople(
      people: [
        .init(
          id: "a",
          name: "민지",
          login: "minji",
          roles: ["design"],
          manages: true,
          opened: true,
          guest: false,
          kept: "관리자가 한 명뿐이에요. 다른 관리자를 먼저 지정해 주세요.",
        ),
        .init(
          id: "b",
          name: "디자인을 맡은 하린",
          login: "harin-with-a-long-github-login-name",
          roles: [],
          manages: false,
          opened: false,
          invitedUntil: 0,
          guest: true,
        ),
        .init(
          id: "c",
          name: "지민",
          roles: [],
          manages: false,
          opened: false,
          blocked: "이 사람이 있는 워크스페이스와 프로젝트를 모두 관리하는 사람만 초대 코드를 만들 수 있어요. 이 사람이 조직의 관리자나 CEO, CTO, CFO면 조직의 관리자여야 해요.",
          guest: false,
        ),
      ],
      candidates: [
        .init(id: "d", name: "도윤", login: "doyun-with-a-long-github-login-name")
      ],
      newcomer: .init(value1: .choice),
    ))
  }

  private func answerRequest() throws {
    try fake.answer("getStatuses", with: [RequestGroup.fixture([.fixture(
      phase: .built,
      actions: [.edit, .deploy, .leave, .merge, .remove],
    )])])
    try fake.answer("getPrd", with: Self.prd)
    var waiting = Components.Schemas.TaskDto.fixture()
    waiting.waited = "디자인, 개인정보를 맡은 사람"
    try fake.answer("getTasks", with: [waiting])
    try fake.answer("getRecords", with: Self.records)
    try fake.answer("getBuild", with: RequestBuild(
      state: .init(value1: .built),
      cancelable: false,
      toSee: [.init(id: "largest", text: "가장 큰 크기에서도 글자가 잘리지 않아요.")],
      branch: "request/a",
      pull: "https://github.com/team/shop/pull/1",
    ))
    try fake.refuse("getBuildShot", status: 404, because: "이 규칙이 보이는 스크린샷이 없어요.")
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
    let defaults = try #require(UserDefaults(suiteName: "NarrowWindowTests"))
    let controller = NSHostingController(
      rootView: view.appEnvironment(defaults, session: session, runner: runner)
    )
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
    let page = PageView(spot: window.trail.current, session: session, window: window)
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

  /// 맥의 창은 이만큼 좁아지지 않아서, 폭이 좁을 때의 배치로 바꿔 iPhone의 폭에서 재요. 글자를 아주 크게 키웠을 때의 배치도 재요.
  @Test(.timeLimit(.minutes(1)), arguments: [DynamicTypeSize.large, .accessibility5])
  func `iPhone에서도 사람과 프로젝트를 고르는 화면이 옆으로 넘치지 않아요`(typeSize: DynamicTypeSize) async throws {
    let team = TeamDesk(window.project)
    await team.people.refresh()
    let workspace = WorkspaceDesk("a", of: session)
    let roles = try #require(window.project.team.value).roles
    let invitation = Invitation(code: "abcd-efgh-ijkl", expiresAt: 0, name: "하린")
    let organized = try #require(Directory.organized.workspace("a"))
    let empty = try #require(Directory.organized.workspace("b"))
    let organization = try #require(Directory.organized.organizations.first)
    let place = WindowPlace(workspace: "b")
    let screens: [(name: String, view: any View)] = [
      ("사람 추가하기", NewMemberForm(roles: roles, desk: team)),
      ("구성원 추가하기", NewPersonForm(desk: workspace)),
      ("초대 코드", InviteSheet(invitation: invitation)),
      ("둘러보기", ProjectBrowser(workspace: organized, session: session) { _ in }),
      ("로그인", SignInForm(session: session)),
      ("처음 고르기", FirstPlace(session: session, sheet: .constant(nil))),
      ("프로젝트 고르기", ProjectChooser(
        session: session,
        directory: .organized,
        sheet: .constant(nil),
      ) { _ in }),
      ("조직 만들기", NewOrganizationForm(session: session) { _ in }),
      ("워크스페이스 만들기", NewWorkspaceForm(organization: organization, session: session) { _ in }),
      ("빈 워크스페이스", EmptyWorkspace(
        workspace: empty,
        session: session,
        place: .constant(place),
        sheet: .constant(nil),
      )),
      ("프로젝트가 없는 설정", EntrySettings(workspace: "b", session: session)),
    ] + [
      SettingsSection.project,
      .people,
      .workspace,
      .members,
      .organization("maker"),
      .everyone("maker"),
    ].map { ($0.title, settings($0)) }
    for (name, view) in screens {
      let screen = view.environment(\.horizontalSizeClass, .compact).dynamicTypeSize(typeSize)
      let width = try await measure(screen, offered: 375).width
      #expect(width <= 375, "\(name)")
    }
  }

  private func settings(_ section: SettingsSection) -> SettingsPane {
    SettingsPane(
      section: section,
      session: session,
      place: WindowPlace(project: FakeServer.project),
      project: window.project,
      showsTitle: false,
    )
  }

  @Test(.timeLimit(.minutes(1)), arguments: [DynamicTypeSize.large, .accessibility5])
  func `iPhone의 폭에서도 폴더를 잇는 화면과 Mac의 상태가 옆으로 넘치지 않아요`(typeSize: DynamicTypeSize) async throws {
    let workspace = try #require(Directory.organized.workspace("a"))
    let away = try #require(Components.Schemas.WorkspaceDto.crowded.project("cafe"))
    runner.start()
    for await isStopped in Observations({ runner.problem != nil }) where isStopped {
      break
    }
    let unsynced = Components.Schemas.ProjectDto.fixture(mapSync: .unlinked)
    let screens: [(name: String, view: any View)] = [
      ("새 프로젝트로 연결하기", LinkSheet(app: Self.app, target: .new(workspace)) { _ in }),
      ("다른 Mac에서 옮겨 연결하기", LinkSheet(app: Self.app, target: .existing(away)) { _ in }),
      ("Mac이 꺼졌다고 알리기", MacNotice(project: away, window: window)),
      ("CI를 연결하지 않았다고 알리기", MapSyncNotice(project: unsynced, window: window)),
      ("이 Mac의 설정", settings(.mac)),
    ]
    for (name, view) in screens {
      let screen = view.environment(\.horizontalSizeClass, .compact).dynamicTypeSize(typeSize)
      let width = try await measure(screen, offered: 375).width
      #expect(width <= 375, "\(name)")
    }
  }

  @Test
  func `프로젝트의 이름이 길어도 사이드바와 결정의 목록이 제 폭을 넘지 않아요`() async throws {
    let window = WindowDesk(fake, session: session, workspace: .crowded)
    try fake.answer("getWorkspaceWorks", with: [Work.fixture(since: 0)])
    await window.works.refresh()
    await window.desk.queue.list.refresh()
    let sidebar = Sidebar(session: session, window: window, project: window.project)
    #expect(try await measure(sidebar, offered: 200).width <= 200)
    #expect(try await measure(DecisionList(window: window), offered: 280).width <= 280)
  }

  @Test(.timeLimit(.minutes(1)), arguments: [DynamicTypeSize.large, .accessibility5])
  func `iPhone에서 이름이 긴 프로젝트를 오가도 화면이 옆으로 넘치지 않아요`(typeSize: DynamicTypeSize) async throws {
    try fake.answer("getDirectory", with: Directory.crowded)
    try fake.answer(notices: [], at: 1, waiting: 128, in: "b")
    await session.directory.refresh()
    _ = await session.notices.receive()
    let window = WindowDesk(fake, session: session, workspace: .crowded)
    await window.desk.queue.list.refresh()
    let decision = try #require(window.desk.decisions(in: .mine).first)
    let screens: [(name: String, view: any View)] = [
      ("결정할 일의 목록", DecisionList(window: window)),
      ("결정", DecisionDetail(decision: decision, window: window, project: window.project)),
      ("서버 구성", ServerPlanCard(plan: .twoServers)),
      ("프로젝트와 워크스페이스 고르기", PlacesSheet(session: session, window: window)),
      ("제목 아래의 이름", SpotBar(projectName: window.projectName, status: session.live.status)),
      ("만들기", ComposeSheet(composing: Composing(kind: .work), window: window)),
    ]
    for (name, view) in screens {
      let screen = view.environment(\.horizontalSizeClass, .compact).dynamicTypeSize(typeSize)
      let width = try await measure(screen, offered: 375).width
      #expect(width <= 375, "\(name)")
    }
  }
}
