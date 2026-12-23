import SwiftUI

/// PRD의 칸 하나예요. 적힌 것이 없으면 제목도 보이지 않아요.
struct PrdSection<Item: Hashable, Row: View>: View {
  let part: PrdPart
  let items: [Item]
  @ContentBuilder let row: (Item) -> Row

  init(_ part: PrdPart, items: [Item], @ContentBuilder row: @escaping (Item) -> Row) {
    self.part = part
    self.items = items
    self.row = row
  }

  var body: some View {
    if !items.isEmpty {
      VStack(alignment: .leading, spacing: 10) {
        PrdHeading(part: part)
        ForEach(items, id: \.self) { row($0) }
      }
    }
  }
}
