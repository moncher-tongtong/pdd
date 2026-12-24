import SwiftUI

/// 시트 안에 늘어놓는 줄이에요. 넓은 창에서는 줄이 많아도 시트가 창보다 길어지지 않게 안에서 밀어 보고, 좁거나 낮은 화면에서는 시트를 통째로 밀어 봐요.
struct SheetCard<Rows: View>: View {
  let count: Int
  @ContentBuilder let rows: Rows
  @Narrow private var isNarrow
  @Low private var isLow

  var body: some View {
    let card = SettingsCard { rows }
    if count > 5, !isNarrow, !isLow {
      ScrollView { card }.frame(height: 280)
    } else {
      card
    }
  }
}
