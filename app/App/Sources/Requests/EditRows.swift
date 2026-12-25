import SwiftUI

/// 줄을 더하고 빼며 고쳐요. 적다가 Return을 누르면 그 아래에 줄을 더해요.
struct EditRows<Value: Equatable, Fields: View>: View {
  let title: String
  @Binding var rows: [PrdDraft.Row<Value>]
  /// 새로 더하는 줄이에요.
  let blank: Value
  @ContentBuilder let fields: (Binding<Value>) -> Fields
  @FocusState private var focused: UUID?
  /// 빼는 버튼이 옆 칸의 첫 줄과 나란해지는 만큼이에요.
  private let drop: Double = Device.hitSize == nil ? 7 : 12

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      ForEach($rows) { $row in
        HStack(alignment: .top, spacing: 8) {
          fields($row.value).focused($focused, equals: row.id)
          Button("\(title) 지우기", systemImage: "minus.circle") {
            rows.removeAll { $0.id == row.id }
          }
          .labelStyle(.iconOnly)
          .buttonStyle(.touch(.borderless))
          .help("\(title) 지우기")
          .padding(.top, drop)
        }
        .onSubmit { add(after: row.id) }
      }
      Button("\(title) 추가하기", systemImage: "plus") { add(after: rows.last?.id) }
        .buttonStyle(.touch(.borderless))
    }
    .submitScope()
  }

  private func add(after id: UUID?) {
    let row = PrdDraft.Row(value: blank)
    let index = rows.firstIndex { $0.id == id }
    rows.insert(row, at: index.map { $0 + 1 } ?? rows.endIndex)
    focused = row.id
  }
}
