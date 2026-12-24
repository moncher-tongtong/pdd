import SwiftUI

/// 이름과 딸린 말을 이어 놓은 한 줄이에요. 길어도 줄을 나누지 않고, 글자를 아주 크게 키웠을 때만 나눠요.
struct NameRow<Texts: View>: View {
  @ContentBuilder let texts: Texts
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
      : AnyLayout(HStackLayout(spacing: 10))
    row { texts }
  }
}
