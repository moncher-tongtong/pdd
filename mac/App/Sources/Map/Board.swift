import PDDApi
import SwiftUI

/// 서버가 정한 자리에 노드와 선을 놓는 판이에요. 두 손가락으로 벌려 키우고, 넘치면 밀어서 봐요.
struct Board<Content: View>: View {
  let bounds: MapRect
  /// 고른 노드의 자리예요. 화면 밖에 있으면 그리로 옮겨 가요.
  let focus: MapRect?
  @ContentBuilder let content: Content
  @State private var room: CGSize = .zero
  @State private var position: ScrollPosition = .init()
  @State private var offset: CGPoint = .zero
  /// 사람이 바꾼 크기예요. 바꾸기 전에는 창의 너비에 맞춰요.
  @State private var chosenScale: Double?
  @GestureState private var pinch = 1.0

  private let margin = 24.0

  private var scale: Double {
    let fitted = min(1, max(0.6, (room.width - margin * 2) / bounds.width))
    return min(2, max(0.3, (chosenScale ?? fitted) * pinch))
  }

  var body: some View {
    ScrollView([.horizontal, .vertical]) {
      ZStack(alignment: .topLeading) { content }
        .frame(width: bounds.width, height: bounds.height, alignment: .topLeading)
        .offset(x: -bounds.x, y: -bounds.y)
        .scaleEffect(scale, anchor: .topLeading)
        .frame(
          width: bounds.width * scale,
          height: bounds.height * scale,
          alignment: .topLeading,
        )
        .padding(margin)
    }
    .defaultScrollAnchor(.center, for: .alignment)
    .scrollPosition($position)
    .onScrollGeometryChange(for: CGPoint.self) { $0.contentOffset } action: { offset = $1 }
    .onChange(of: focus) { reveal() }
    .onChange(of: room) { reveal() }
    .onGeometryChange(for: CGSize.self) { $0.size } action: { room = $0 }
    .gesture(
      MagnifyGesture()
        .updating($pinch) { value, pinch, _ in pinch = value.magnification }
        .onEnded { value in
          chosenScale = min(2, max(0.3, scale * value.magnification))
        }
    )
  }

  private func reveal() {
    guard let focus else { return }
    let frame = CGRect(
      x: (focus.x - bounds.x) * scale + margin,
      y: (focus.y - bounds.y) * scale + margin,
      width: focus.width * scale,
      height: focus.height * scale,
    )
    guard !CGRect(origin: offset, size: room).contains(frame) else { return }
    withAnimation(.easeOut(duration: 0.2)) {
      position.scrollTo(point: CGPoint(
        x: max(0, frame.midX - room.width / 2),
        y: max(0, frame.midY - room.height / 2),
      ))
    }
  }
}

extension View {
  /// 판 위에서 서버가 정한 자리에 놓아요.
  func placed(at rect: MapRect) -> some View {
    frame(width: rect.width, height: rect.height).offset(x: rect.x, y: rect.y)
  }
}

extension MapPoint {
  var point: CGPoint {
    CGPoint(x: x, y: y)
  }
}

extension Card {
  var rect: MapRect {
    MapRect(x: x, y: y, width: width, height: height)
  }
}
