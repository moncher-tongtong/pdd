import SwiftUI

/// 본문 오른쪽에 같은 바탕으로 이어 놓는 칸이에요. 탭 배치에서는 아래에서 올라오는 시트가 돼서 이름과 닫는 버튼을 둬요.
///
/// `.inspector`는 본문과 다른 바탕을 깔고, 본문을 두 번 붙여서 받는 것도 두 번 받아요. 그래서 쓰지 않아요.
struct SideColumn<Column: View>: ViewModifier {
  let title: String
  @Binding var isOpen: Bool
  /// 창이 넓으면 넓게, 좁으면 좁게 써요.
  let width: ClosedRange<Double>
  @ContentBuilder let column: Column
  @Environment(\.horizontalSizeClass) private var windowWidth
  @Environment(\.verticalSizeClass) private var windowHeight

  func body(content: Content) -> some View {
    let arrangement = Arrangement(width: windowWidth, height: windowHeight)
    HStack(spacing: 0) {
      content.frame(maxWidth: .infinity, maxHeight: .infinity)
      if isOpen, arrangement == .sidebar {
        column
          .frame(minWidth: width.lowerBound, maxWidth: width.upperBound)
          .transition(.move(edge: .trailing).combined(with: .opacity))
      }
    }
    .animation(.snappy(duration: 0.2), value: isOpen)
    .sheet(isPresented: arrangement == .tabs ? $isOpen : .constant(false)) {
      column
        .safeAreaBar(edge: .top) { head }
        .presentationDragIndicator(.visible)
        .touchDefaults()
    }
  }

  private var head: some View {
    Text(title)
      .font(.headline)
      .frame(maxWidth: .infinity, minHeight: Device.hitSize)
      .overlay(alignment: .leading) {
        Button("닫기", systemImage: "xmark") { isOpen = false }
          .labelStyle(.iconOnly)
          .buttonStyle(.touch(.glass))
          .buttonBorderShape(.circle)
      }
      .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
      .padding(.horizontal, 16)
      .padding(.top, 16)
      .padding(.bottom, 4)
  }
}
