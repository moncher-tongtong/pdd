import AppKit
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct NewWorkspaceFormTests {
  @MainActor
  private final class Opened {
    var workspace: String?
  }

  private let fake: FakeServer = .init()
  private let session: Session
  private let opened: Opened = .init()

  init() throws {
    session = Session(server: fake.server)
    try fake.answer("postWorkspace", status: 201, with: Workspace.fixture())
    try fake.answer("getDirectory", with: Directory.fixture([]))
  }

  private func open(asksOrganization: Bool) async throws -> ViewWindow {
    let window = try await ViewWindow(
      Color.clear.sheet(isPresented: .constant(true)) {
        NewWorkspaceForm(asksOrganization: asksOrganization, session: session) { [opened] in
          opened.workspace = $0
        }
      }
    )
    try await window.settle()
    return window
  }

  /// 초점이 있는 칸에 적고 ↩를 눌러요.
  private func write(_ text: String, in window: ViewWindow) async throws {
    let field = try #require(window.window.attachedSheet?.firstResponder as? NSTextView)
    field.insertText(text, replacementRange: NSRange(location: NSNotFound, length: 0))
    try await window.settle()
    field.insertNewline(nil)
    try await window.settle()
  }

  private func forms() throws -> [Components.Schemas.WorkspaceFormDto] {
    try fake.received("postWorkspace", as: Components.Schemas.WorkspaceFormDto.self)
  }

  @Test
  func `이름만 적으면 만들고 그 워크스페이스로 가요`() async throws {
    let window = try await open(asksOrganization: false)
    try await write("연구소", in: window)
    #expect(try forms() == [.init(name: "연구소")])
    #expect(opened.workspace == "a")
    window.window.close()
  }

  @Test
  func `조직에 이름이 없으면 함께 묻고, 비워 두면 만들지 않아요`() async throws {
    let window = try await open(asksOrganization: true)
    try await write("연구소", in: window)
    #expect(try forms().isEmpty)
    try await write("메이커", in: window)
    #expect(try forms() == [.init(name: "연구소", organization: "메이커")])
    #expect(opened.workspace == "a")
    window.window.close()
  }

  @Test
  func `만들지 못하면 까닭을 남기고 그대로 있어요`() async throws {
    try fake.refuse("postWorkspace", because: "조직의 이름도 적어야 해요.")
    let window = try await open(asksOrganization: false)
    try await write("연구소", in: window)
    #expect(session.errand.refusal(of: .makeWorkspace) == "조직의 이름도 적어야 해요.")
    #expect(opened.workspace == nil)
    window.window.close()
  }
}
