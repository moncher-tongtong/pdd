import SwiftUI

/// 나눈 말이에요. 맨 아래를 보고 있으면 늘어나는 말을 따라 내려가고, 위를 읽고 있으면 그 자리에 있어요.
struct ChatTimeline: View {
  let desk: ChatDesk
  @State private var position: ScrollPosition = .init(edge: .bottom)
  @State private var isAtEnd = true
  /// 아직 그리지 않은 앞의 말이 몇 개인지예요. 말이 수백 개여도 열 때 멈칫하지 않아요.
  @State private var hiddenCount: Int

  init(desk: ChatDesk) {
    self.desk = desk
    _hiddenCount = State(initialValue: max(0, desk.lines.count - 60))
  }

  var body: some View {
    let shown = desk.lines.dropFirst(hiddenCount)
    ScrollView {
      // `LazyVStack`은 높이가 제각각인 말의 전체 높이를 잘못 어림잡아서 맨 아래가 비어 보여요.
      VStack(alignment: .leading, spacing: 20) {
        if hiddenCount > 0, let first = shown.first {
          Button("앞에서 한 말 더 보기", systemImage: "chevron.up") {
            hiddenCount = max(0, hiddenCount - 60)
            position.scrollTo(id: first.id, anchor: .bottom)
          }
          .buttonStyle(.touch(.borderless))
          .frame(maxWidth: .infinity)
        }
        ForEach(shown) { ChatRow(line: $0) }
        ChatNotice(desk: desk)
      }
      .scrollTargetLayout()
      .textSelection(.enabled)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(16)
    }
    .scrollPosition($position)
    .defaultScrollAnchor(.bottom, for: .initialOffset)
    .onScrollGeometryChange(for: Extent.self, of: Extent.init) { old, new in
      if isAtEnd, old.height != new.height || old.room != new.room {
        position.scrollTo(edge: .bottom)
      } else {
        isAtEnd = new.isAtEnd
      }
    }
    .onChange(of: desk.errand.running) { _, running in
      if running == .say {
        position.scrollTo(edge: .bottom)
      }
    }
    .overlay(alignment: .bottom) {
      if !isAtEnd {
        Button("맨 아래로", systemImage: "arrow.down") { position.scrollTo(edge: .bottom) }
          .buttonStyle(.touch(.glass))
          .tint(nil)
          .buttonBorderShape(.capsule)
          .padding(.bottom, 12)
          .transition(.opacity)
      }
    }
    .animation(.snappy(duration: 0.15), value: isAtEnd)
  }
}

/// 말이 늘거나 적는 칸이 커진 것과 사람이 밀어서 옮긴 것을 가려요.
private struct Extent: Equatable {
  let height: Double
  let room: Double
  let isAtEnd: Bool

  init(_ geometry: ScrollGeometry) {
    height = geometry.contentSize.height
    room = geometry.containerSize.height - geometry.contentInsets.bottom
    isAtEnd = height + geometry.contentInsets.bottom - geometry.visibleRect.maxY < 40
  }
}
