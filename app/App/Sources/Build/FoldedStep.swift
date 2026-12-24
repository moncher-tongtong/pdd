import SwiftUI

/// 누르면 아래에 자세한 내용이 펼쳐지는 일이에요.
struct FoldedStep<Detail: View>: View {
  let text: String
  let isOpen: Bool
  let toggle: () -> Void
  @ContentBuilder let detail: Detail
  /// 앞에 놓인 그림의 높이예요. `StepThread`가 정한 것과 같아야 글과 나란해요.
  @Fitted private var lineHeight = 18
  /// 손가락으로 누를 만한 높이가 되게 위아래로 넓힌 만큼이에요. 앞에 놓인 그림도 이만큼 내려와요.
  private let room: Double = Device.hitSize == nil ? 0 : 11

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Button(action: toggle) {
        HStack(spacing: 6) {
          ToolText(text: text)
          FoldMark(isOpen: isOpen)
        }
        .frame(minHeight: lineHeight)
        .padding(.vertical, room)
        .contentShape(.rect)
      }
      .buttonStyle(.touch(.plain))
      .accessibilityValue(isOpen ? "펼침" : "접힘")
      if isOpen {
        detail.padding(.bottom, 6)
      }
    }
    .alignmentGuide(.top) { [room] in $0[.top] + room }
  }
}
