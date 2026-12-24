import SwiftUI

/// 배포에 드는 기능 한 줄이에요. 이름을 누르면 그 PRD를 열어요.
struct ReleaseLine<Tail: View>: View {
  let label: String
  let open: () -> Void
  @ContentBuilder let tail: Tail

  var body: some View {
    HStack(spacing: 12) {
      Button(action: open) {
        Text(label)
          .multilineTextAlignment(.leading)
          .frame(maxWidth: .infinity, minHeight: Device.hitSize, alignment: .leading)
          .contentShape(.rect)
      }
      .buttonStyle(.touch(.plain))
      tail
    }
    .padding(.horizontal, 16)
    .padding(.vertical, 8)
  }
}
