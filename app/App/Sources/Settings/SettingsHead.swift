import SwiftUI

/// 아래에 늘어놓은 것이 무엇인지 알리고, 오른쪽 버튼으로 새것을 더해요.
struct SettingsHead: View {
  var title: String?
  let guide: String
  let verb: String
  let add: () -> Void
  @Narrow private var isNarrow

  var body: some View {
    let head = isNarrow
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(alignment: .top, spacing: 32))
    head {
      VStack(alignment: .leading, spacing: 4) {
        if let title {
          Text(title).font(.headline)
        }
        Text(guide)
          .foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      Button(verb, systemImage: "plus", action: add)
    }
  }
}
