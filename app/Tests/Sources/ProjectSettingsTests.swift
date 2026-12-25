import AppKit
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct ProjectSettingsTests {
  private func every<Kind: NSView>(_: Kind.Type, in view: NSView) -> [Kind] {
    [view as? Kind].compactMap(\.self) + view.subviews.flatMap { every(Kind.self, in: $0) }
  }

  @Test
  func `모두에게 열기 전에, 들어온 사람이 main에 합치고 앱과 서버도 내보낼 수 있다고 알리고 물어요`() async throws {
    let fake = FakeServer()
    let window = try await ViewWindow(
      ProjectSettings(project: .fixture(), session: Session(server: fake.server))
        .frame(width: 640)
    )
    let content = try #require(window.window.contentView)
    let sight = try #require(every(NSPopUpButton.self, in: content).first)
    sight.menu?.performActionForItem(at: sight.indexOfItem(withTitle: "워크스페이스 전체"))
    try await window.settle()
    let question = try #require(window.window.attachedSheet?.contentView)
    let told = every(NSTextField.self, in: question).map(\.stringValue).joined(separator: "\n")
    #expect(told.contains("main에 합칠 수 있어요"))
    #expect(told.contains("앱과 서버도 배포할 수 있어요"))
    #expect(fake.receivedCount(of: "putProject") == 0)
    window.window.close()
  }
}
