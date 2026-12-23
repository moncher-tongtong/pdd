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

  /// PRD가 멈춘 까닭은 본문이 다시 정리하는 버튼과 함께 보여 줘서 여기서는 빼요.
  private var note: Components.Schemas.StatusNoteDto? {
    guard let note = request.note?.value1, note.text != desk.feed.value?.problem else { return nil }
    return note
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .firstTextBaseline, spacing: 16) {
        Text(request.label).font(.system(size: 24, weight: .semibold))
        Spacer(minLength: 0)
        if let edit {
          Button(action: desk.edit) {
            HStack(spacing: 6) {
              Text("수정")
              KeyHint(keys: "E")
            }
          }
          .disabled(edit.blocked != nil)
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
        Text(blocked).font(.callout).foregroundStyle(.tertiary)
      }
      if let product = desk.feed.value?.prd?.value1.product {
        let line = desk.feed.value?.prd?.value1.line
        Button { workspace.open(product.id, on: .map) } label: {
          Chip(
            text: [line?.label, product.label].compactMap(\.self).joined(separator: " › "),
            symbol: Page.map.symbol,
          )
        }
        .buttonStyle(.plain)
        .help("기능 맵에서 보기")
      }
    }
    .onKey { key in
      guard key == "e", let edit, edit.blocked == nil else { return false }
      desk.edit()
      return true
    }
  }
}
