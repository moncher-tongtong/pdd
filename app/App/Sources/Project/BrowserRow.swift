import SwiftUI

/// 둘러보기 시트의 프로젝트 한 줄이에요. 들어가거나 되살리는 버튼을 오른쪽에 두고, 글자가 아주 크면 아래로 내려요.
struct BrowserRow<Details: View, Control: View>: View {
  /// 들어가거나 되살리지 못한 까닭이에요.
  let refusal: String?
  @ContentBuilder let details: Details
  @ContentBuilder let control: Control
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 12))
    VStack(alignment: .leading, spacing: 8) {
      row {
        details.frame(maxWidth: .infinity, alignment: .leading)
        control
      }
      RefusalLabel(reason: refusal)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 10)
  }
}
