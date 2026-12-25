import AppKit
import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
struct MainWindowTests {
  private let reach: WindowReach = .init()
  private let fake: FakeServer = .init()
  private let session: Session
  private let windowDesk: WindowDesk

  init() {
    session = Session(server: fake.server)
    windowDesk = WindowDesk(fake, session: session)
  }

  private func open() async throws -> ViewWindow {
    let defaults = try #require(UserDefaults(suiteName: "MainWindowTests"))
    return try await ViewWindow(
      ZStack {
        MainWindow(session: session, window: windowDesk)
        WindowReach.Menu(reach: reach)
      }
      .task { await session.follow() }
      .appEnvironment(defaults, session: session)
    )
  }

  @Test
  func `다른 창이 위에 떠서 키를 가져가면 메뉴가 뒤의 화면에 시키지 못해요`() async throws {
    let window = try await open()
    #expect(reach.window === windowDesk)
    NotificationCenter.default.post(name: NSWindow.didResignKeyNotification, object: window.window)
    try await window.settle()
    #expect(reach.window == nil)
    #expect(reach.showsCommands == nil)
    NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: window.window)
    try await window.settle()
    #expect(reach.window === windowDesk)
    #expect(reach.showsCommands == false)
  }

  @Test
  func `명령 메뉴가 떠 있으면 메뉴로는 닫기만 할 수 있어요`() async throws {
    let window = try await open()
    windowDesk.showsCommands = true
    try await window.settle()
    #expect(reach.window == nil)
    #expect(reach.showsCommands == true)
  }

  @Test
  func `명령 메뉴의 칸에서 초점이 나가도 뒤의 화면이 한 글자 단축키를 듣지 않아요`() async throws {
    let window = try await open()
    windowDesk.showsCommands = true
    try await window.settle()
    window.window.makeFirstResponder(nil)
    try await window.press("c")
    #expect(windowDesk.composing == nil)
    windowDesk.showsCommands = false
    try await window.settle()
    try await window.press("c")
    #expect(windowDesk.composing != nil)
  }

  @Test
  func `아이디어를 고치다 다른 아이디어로 가면 고치는 창이 따라오지 않고, 돌아오면 이어 적어요`() async throws {
    let edit = Components.Schemas.IdeaActionDto(kind: .init(value1: .edit))
    try fake.answer("getIdeas", with: [
      IdeaGroup.fixture(["a", "b"].map { .fixture(id: $0, actions: [edit]) })
    ])
    await windowDesk.project.ideas.refresh()
    windowDesk.open("a", on: .ideas)
    let window = try await open()
    try await window.press("e")
    try await window.press("ㅋ")
    #expect(window.window.attachedSheet != nil)
    let written = windowDesk.project.ideaDesk.edits["a"]
    windowDesk.open("b", on: .ideas)
    try await window.settle()
    #expect(window.window.attachedSheet == nil)
    windowDesk.open("a", on: .ideas)
    try await window.settle()
    #expect(window.window.attachedSheet != nil)
    #expect(windowDesk.project.ideaDesk.edits["a"] == written)
  }

  @Test
  func `올리는 동안에는 만들기 창을 닫지 못해서 올리지 못한 까닭이 보여요`() async throws {
    try fake.refuse("postIdea", because: "이름이 너무 길어요.")
    windowDesk.composer.draft = Draft(label: "기록", body: "나중에 보고 싶어요.")
    windowDesk.composing = Composing(kind: .idea)
    let window = try await open()
    fake.whileAnswering("postIdea") {
      try? await window.settle()
      try? await window.press("\u{1b}")
    }
    #expect(await !windowDesk.composer.propose())
    #expect(windowDesk.composing != nil)
    #expect(windowDesk.composer.errand.refusal == "이름이 너무 길어요.")
    try await window.settle()
    try await window.press("\u{1b}")
    #expect(windowDesk.composing == nil)
  }

  @Test
  func `요청을 열거나 볼 것을 바꾸면 한 번만 받아요`() async throws {
    try fake.answer("getStatuses", with: [RequestGroup.fixture([.fixture()])])
    let window = try await open()
    windowDesk.open("a", on: .requests)
    for _ in 1 ... 5 {
      try await window.settle()
    }
    #expect(fake.receivedCount(of: "getPrd") == 1)
    windowDesk.project.requestDesk.section = .changes
    for _ in 1 ... 5 {
      try await window.settle()
    }
    #expect(fake.receivedCount(of: "getBuildChanges") == 1)
    #expect(fake.receivedCount(of: "getBuild") == 1)
  }

  @Test
  func `돌려보내는 까닭을 적다가 ⌘Return을 누르면 적은 까닭을 보내요`() async throws {
    try fake.answer(tasks: [Components.Schemas.TaskDto.fixture()])
    let desk = windowDesk.desk
    await desk.queue.list.refresh()
    windowDesk.open(.init("a"))
    let window = try await open()
    desk.isGivingBack = true
    try await Task.sleep(for: .seconds(1))
    let popover = try #require(window.window.childWindows?.first)
    popover.selectNextKeyView(nil)
    popover.firstResponder?.insertText("소리를 끄는 곳이 없어요.")
    try await window.settle()
    try fake.answer(
      "postVote",
      status: 201,
      with: Components.Schemas.TaskDto.fixture(state: .returned),
    )
    let submit = try #require(NSEvent.keyEvent(
      with: .keyDown,
      location: .zero,
      modifierFlags: .command,
      timestamp: 0,
      windowNumber: popover.windowNumber,
      context: nil,
      characters: "\r",
      charactersIgnoringModifiers: "\r",
      isARepeat: false,
      keyCode: 0,
    ))
    // 앱은 ⌘과 함께 누른 키를 단축키로 먼저 묻고, 아무도 받지 않으면 초점이 있는 칸에 넘겨요.
    if !popover.performKeyEquivalent(with: submit) {
      popover.sendEvent(submit)
    }
    try await window.settle()
    let sent = try fake.received("postVote", as: Components.Schemas.VoteFormDto.self)
    #expect(sent == [.init(approve: false, note: "소리를 끄는 곳이 없어요.")])
  }

  @Test
  func `보고 합칠 결정을 열면 확인할 규칙을 찍은 화면과 함께 보여 주고, 받아들이면 합치게 해요`() async throws {
    let held = "사람이 화면에서 확인할 규칙이 남아 있어요."
    try fake.answer(tasks: [.fixture(
      kind: .merge,
      reason: held,
      toSee: [.init(id: "near-photo", text: "사진이 날짜 가까이에 보여요.")],
    )])
    try fake.answer("getBuild", with: RequestBuild(state: .init(value1: .built), cancelable: false))
    try fake.refuse("getBuildShot", status: 404, because: "이 규칙이 보이는 스크린샷이 없어요.")
    let desk = windowDesk.desk
    await desk.queue.list.refresh()
    windowDesk.open(.init("a"))
    let window = try await open()
    for _ in 1 ... 5 {
      try await window.settle()
    }
    let written = try await window.written()
    #expect(written.contains(held))
    #expect(written.contains("이 규칙이 보이는 스크린샷이 없어요."))
    let spoken = try await window.spoken()
    #expect(spoken.contains("사진이 날짜 가까이에 보여요."))
    #expect(spoken.contains { $0.contains("main에 합치기") })
    let approved = Components.Schemas.TaskDto.fixture(kind: .merge, state: .approved, reason: held)
    try fake.answer("postVote", status: 201, with: approved)
    await desk.approve()
    let sent = try fake.received("postVote", as: Components.Schemas.VoteFormDto.self)
    #expect(sent == [.init(approve: true)])
    #expect(windowDesk.toaster.toast?.title == "main에 합치기로 했어요")
  }

  @Test
  func `합칠지 묻는 사이에 다시 만들었으면 새로 만든 것을 처음부터 보게 창을 닫아요`() async throws {
    try fake.answer("getStatuses", with: [
      RequestGroup.fixture([.fixture(phase: .built, actions: [.merge])])
    ])
    var built = RequestBuild(state: .init(value1: .built), cancelable: false, head: "first")
    try fake.answer("getBuild", with: built)
    await windowDesk.project.requests.refresh()
    windowDesk.open("a", on: .requests)
    let window = try await open()
    let desk = windowDesk.project.requestDesk.build(of: "a")
    await desk.build.refresh()
    desk.isConfirming = true
    try await window.settle()
    #expect(window.window.attachedSheet != nil)
    built.head = "second"
    try fake.answer("getBuild", with: built)
    await desk.build.refresh()
    try await window.settle()
    #expect(window.window.attachedSheet == nil)
  }

  @Test
  func `합칠지 묻다가 다른 곳으로 가면 돌아와도 다시 묻지 않아요`() async throws {
    try fake.answer("getStatuses", with: [
      RequestGroup.fixture([.fixture(phase: .built, actions: [.merge])])
    ])
    await windowDesk.project.requests.refresh()
    windowDesk.open("a", on: .requests)
    let window = try await open()
    windowDesk.project.requestDesk.build(of: "a").isConfirming = true
    try await window.settle()
    #expect(window.window.attachedSheet != nil)
    windowDesk.go(to: .decisions)
    try await window.settle()
    windowDesk.open("a", on: .requests)
    try await window.settle()
    #expect(window.window.attachedSheet == nil)
  }
}
