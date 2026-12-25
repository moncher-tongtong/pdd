import SwiftUI

/// 시트에 띄우는 양식이에요. 좁거나 낮은 화면에서는 자판이 올라와도 보이게 할 일을 아래에 붙여 둬요.
struct SheetForm<Content: View, Actions: View>: View {
  let width: CGFloat
  var padding: CGFloat = 20
  var spacing: CGFloat = 16
  /// 좁거나 낮은 화면에서만 위에 적는 이름이에요. 넓은 창에서는 무엇을 누르고 열었는지 뒤에 보여요.
  var narrowTitle: String?
  /// 넓은 창에서 할 일 위에 줄을 그어 나눠요.
  var isDivided = false
  @ContentBuilder let content: Content
  @ContentBuilder let actions: Actions
  @Narrow private var isNarrow
  @Low private var isLow

  var body: some View {
    if isNarrow || isLow {
      FieldScroll {
        VStack(alignment: .leading, spacing: spacing) {
          if let narrowTitle {
            Text(narrowTitle).font(.title2.weight(.semibold))
          }
          content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 20)
        .padding(.vertical, 28)
      }
      .scrollBounceBehavior(.basedOnSize)
      .safeAreaBar(edge: .bottom) {
        VStack(spacing: 12) { actions }
          .barText()
          .controlSize(.large)
          .padding(.horizontal, 20)
          .padding(.vertical, 12)
      }
      .presentationDetents([.medium, .large])
      .touchDefaults()
      .holdsKeys()
    } else {
      VStack(alignment: .leading, spacing: spacing) {
        content
        if isDivided {
          Theme.hairline.frame(height: 1).padding(.horizontal, -padding)
        }
        actions
      }
      .padding(padding)
      // 글이 두 줄로 접히면 창이 높이를 정하지 못하고 되풀이하다가 앱이 죽어요.
      .fixedSize(horizontal: false, vertical: true)
      .formSheet(width: width)
    }
  }
}
