import PDDApi
import SwiftUI

/// 서버가 정한 자리에 노드와 선을 놓는 판이에요.
struct Board<Content: View>: View {
  let bounds: MapRect
  /// 고른 것의 자리예요. 가려져 있으면 보이게 옮겨요.
  let focus: MapRect?
  /// 빈 곳을 눌렀을 때 해요.
  let clear: () -> Void
  @ContentBuilder let content: Content
  @State private var remote: BoardRemote = .init()

  var body: some View {
    BoardCanvas(
      size: CGSize(width: bounds.width, height: bounds.height),
      focus: focus.map {
        CGRect(x: $0.x - bounds.x, y: $0.y - bounds.y, width: $0.width, height: $0.height)
      },
      remote: remote,
      clear: clear,
    ) {
      ZStack(alignment: .topLeading) { content }
        .font(.card)
        .frame(width: bounds.width, height: bounds.height, alignment: .topLeading)
        .offset(x: -bounds.x, y: -bounds.y)
    }
    // 판은 탭 막대 아래까지 깔리고 버튼은 그 위에 남아요.
    .ignoresSafeArea(edges: .bottom)
    .overlay(alignment: .bottomTrailing) { BoardControls(remote: remote) }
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
