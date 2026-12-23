import AppKit
import SwiftUI
import Testing
@testable import PDD

@MainActor
struct BoardScrollerTests {
  private let scroller: BoardScroller = .init(frame: CGRect(x: 0, y: 0, width: 800, height: 600))
  private let window: NSWindow

  init() {
    window = NSWindow(
      contentRect: CGRect(x: 0, y: 0, width: 800, height: 600),
      styleMask: [.borderless],
      backing: .buffered,
      defer: false,
    )
    window.isReleasedWhenClosed = false
    window.contentView = scroller
    scroller.documentView = NSHostingView(
      rootView: BoardSheet(size: CGSize(width: 400, height: 3000), zoom: scroller.zoom, clear: {}) {
        Color.red
      }
    )
    scroller.resize(to: CGSize(width: 400, height: 3000))
    scroller.layoutSubtreeIfNeeded()
  }

  /// 창의 한 자리에 보이는 내용의 자리예요.
  private func content(at point: CGPoint) -> CGPoint {
    let visible = scroller.documentVisibleRect
    return CGPoint(
      x: (visible.minX + point.x - BoardScroller.margin) / scroller.zoom.scale,
      y: (visible.minY + 600 - point.y - BoardScroller.margin) / scroller.zoom.scale,
    )
  }

  @Test
  func `벌리면 커서 아래에 있던 것이 그 자리에 머물러요`() throws {
    // 공개된 API로는 벌리는 이벤트를 만들 수 없어서 이벤트의 번호를 적어요.
    let raw = try #require(CGEvent(source: nil))
    raw.type = try #require(CGEventType(rawValue: 29))
    raw.location = CGPoint(x: 500, y: 150)
    raw.setIntegerValueField(try #require(CGEventField(rawValue: 110)), value: 8)
    raw.setDoubleValueField(try #require(CGEventField(rawValue: 113)), value: 0.5)
    let event = try #require(NSEvent(cgEvent: raw))
    let before = content(at: event.locationInWindow)
    window.contentView?.hitTest(CGPoint(x: 400, y: 300))?.magnify(with: event)
    let after = content(at: event.locationInWindow)
    #expect(scroller.zoom.scale == 1.5)
    #expect(abs(after.x - before.x) < 1)
    #expect(abs(after.y - before.y) < 1)
  }

  @Test
  func `가려진 곳은 보이게 옮기고, 보이는 곳은 그대로 둬요`() async throws {
    let start = scroller.documentVisibleRect
    scroller.reveal(CGRect(x: 100, y: 100, width: 200, height: 60))
    try await Task.sleep(for: .milliseconds(400))
    #expect(scroller.documentVisibleRect == start)
    let target = CGRect(x: 100, y: 2000, width: 200, height: 60)
    scroller.reveal(target)
    try await Task.sleep(for: .milliseconds(400))
    let shown = scroller.documentVisibleRect
      .offsetBy(dx: -BoardScroller.margin, dy: -BoardScroller.margin)
    #expect(shown.contains(target))
    #expect(abs(shown.minX - start.minX + BoardScroller.margin) < 1)
  }
}
