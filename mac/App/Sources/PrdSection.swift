import SwiftUI

/// PRD의 칸 하나예요. 적힌 것이 없으면 제목도 보이지 않아요.
struct PrdSection<Item: Hashable, Row: View>: View {
  let title: String
  let items: [Item]
  @ContentBuilder let row: (Item) -> Row

  var body: some View {
    if !items.isEmpty {
      VStack(alignment: .leading, spacing: 8) {
        Text(title).font(.callout).fontWeight(.medium).foregroundStyle(.secondary)
        ForEach(items, id: \.self) { row($0).lineSpacing(3) }
      }
    }
  }
}

extension PrdSection where Item == String, Row == Text {
  init(title: String, lines: [String]) {
    self.init(title: title, items: lines) { Text($0) }
  }
}
