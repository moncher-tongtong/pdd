import SwiftUI

/// 설정의 한 묶음이에요. 줄마다 `SettingsRow`를 놓아요.
struct SettingsCard<Rows: View>: View {
  let title: String
  @ContentBuilder let rows: Rows

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      Text(title).font(.headline)
      VStack(spacing: 0) {
        Group(subviews: rows) { rows in
          ForEach(rows) { row in
            row
            if row.id != rows.last?.id {
              Theme.hairline.frame(height: 1)
            }
          }
        }
      }
      .background(Theme.raised, in: .rect(cornerRadius: 10))
      .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline) }
    }
  }
}
