import AppKit
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

/// 이름만 적어 조직과 워크스페이스를 만들어요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
struct NamingFormTests {
  @MainActor
  private final class Opened {
    var workspace: String?
  }

  private let fake: FakeServer = .init()
  private let session: Session
  private let opened: Opened = .init()

  init() throws {
    session = Session(server: fake.server)
    try fake.answer("getDirectory", with: Directory.fixture([]))
  }

  /// 양식을 띄우고 초점이 있는 칸에 이름을 적고 ↩를 눌러요.
  private func write(_ name: String, in form: some View) async throws {
    let window = try await ViewWindow(Color.clear.sheet(isPresented: .constant(true)) { form })
    try await window.settle()
    let field = try #require(window.window.attachedSheet?.firstResponder as? NSTextView)
    field.insertText(name, replacementRange: NSRange(location: NSNotFound, length: 0))
    try await window.settle()
    field.insertNewline(nil)
    try await window.settle()
    window.window.close()
  }

  @Test
  func `조직을 만들면 함께 만들어진 워크스페이스로 가요`() async throws {
    let made = Components.Schemas.NewOrganizationDto(id: "maker", workspace: "a")
    try fake.answer("postOrganization", status: 201, with: made)
    let form = NewOrganizationForm(session: session) { [opened] in opened.workspace = $0 }
    try await write("메이커", in: form)
    let forms = try fake.received("postOrganization", as: Components.Schemas.NameFormDto.self)
    #expect(forms == [.init(name: "메이커")])
    #expect(opened.workspace == "a")
  }

  @Test
  func `워크스페이스는 고른 조직에 만들고 그 워크스페이스로 가요`() async throws {
    try fake.answer("postWorkspace", status: 201, with: Workspace.fixture())
    let organization = DirectoryOrganization.fixture(id: "lab", manages: true, workspaces: [])
    let form = NewWorkspaceForm(organization: organization, session: session) { [opened] in
      opened.workspace = $0
    }
    try await write("연구소", in: form)
    let forms = try fake.received("postWorkspace", as: Components.Schemas.WorkspaceFormDto.self)
    #expect(forms == [.init(name: "연구소", organization: "lab")])
    #expect(opened.workspace == "a")
  }

  @Test
  func `만들지 못하면 까닭을 남기고 그대로 있어요`() async throws {
    try fake.refuse("postOrganization", because: "이름은 60자까지 적어요.")
    let form = NewOrganizationForm(session: session) { [opened] in opened.workspace = $0 }
    try await write("메이커", in: form)
    #expect(session.errand.refusal(of: .makeOrganization) == "이름은 60자까지 적어요.")
    #expect(opened.workspace == nil)
  }
}
