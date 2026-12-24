import PDDApi
import SwiftUI

/// 요청의 이름과 지금 상태예요. 고칠 수 있으면 고치는 버튼을 함께 보여 줘요.
struct PrdHeader: View {
  let request: Request
  let desk: PrdDesk
  let workspace: Workspace

  private var edit: Components.Schemas.StatusActionDto? {
    desk.editing == nil ? request.action(.edit) : nil
  }

  /// PRD가 멈춘 까닭은 다시 정리하는 버튼과 함께, 만들다 물은 것은 누가 정하는지와 함께 바로 아래에 나와서 여기서는 빼요.
  private var note: Components.Schemas.StatusNoteDto? {
    guard
      let note = request.note?.value1,
      note.text != desk.feed.value?.problem,
      request.phase.value1 != .asking
    else { return nil }
    return note
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      WrapRow {
        DetailTitle(text: request.label)
          .frame(minWidth: 180, maxWidth: .infinity, alignment: .leading)
        HStack {
          if let edit {
            Button(action: desk.edit) { KeyLabel(title: "수정", keys: "E") }
              .disabled(edit.blocked != nil)
          }
        }
      }
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        StatusGlyph(request.phase.value1).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 2 }
        if let note {
          RequestNote(note: note)
        } else {
          Text(request.phase.value1.label).foregroundStyle(.secondary)
        }
      }
      if let blocked = edit?.blocked {
        Text(blocked).font(.callout).foregroundStyle(.secondary)
      }
      if let product = desk.feed.value?.prd?.value1.product {
        let line = desk.feed.value?.prd?.value1.line
        Button { workspace.open(product.id, on: .map) } label: {
          Chip(
            text: [line?.label, product.label].compactMap(\.self).joined(separator: " › "),
            symbol: Page.map.symbol,
          )
        }
        .buttonStyle(.touch(.plain))
        .help("기능 맵에서 보기")
      }
    }
    .onKey { key in
      guard key == "e", request.allows(.edit) else { return false }
      desk.edit()
      return true
    }
  }
}
