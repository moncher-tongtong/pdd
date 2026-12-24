import SwiftUI

/// 자리가 넉넉할 때만 보이는 것이에요. 좁을 때 빠져도 열어 보면 나오는 것에만 써요.
struct WideOnly<Content: View>: View {
  @ContentBuilder let content: Content
  @Narrow private var isNarrow

  var body: some View {
    if !isNarrow {
      content
    }
  }
}
