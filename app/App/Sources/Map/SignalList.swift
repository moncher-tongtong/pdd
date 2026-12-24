import PDDApi
import SwiftUI

/// 플래그나 이벤트를 원격의 값, 코드에서 쓴 곳과 함께 적어요. 없으면 아무것도 보이지 않아요.
struct SignalList<Reading: View>: View {
  let title: String
  let signals: [Signal]
  /// 원격을 읽지 못한 까닭이에요. 아직 읽고 있으면 없어요.
  let notes: [String]?
  @ContentBuilder let reading: (Signal) -> Reading

  var body: some View {
    if !signals.isEmpty {
      DetailSection(title: title) {
        ForEach(signals, id: \.key) { signal in
          VStack(alignment: .leading, spacing: 3) {
            let key = Text(signal.key).font(.callout.monospaced())
            ViewThatFits(in: .horizontal) {
              HStack(spacing: 8) {
                key
                Spacer(minLength: 0)
                reading(signal)
              }
              VStack(alignment: .leading, spacing: 3) {
                key
                reading(signal)
              }
            }
            ForEach(signal.uses, id: \.self) { use in
              Text(verbatim: "\(use.file):\(Int(use.line))")
                .font(.subheadline)
                .foregroundStyle(.secondary)
            }
          }
        }
        if let notes {
          ForEach(notes, id: \.self) { Text($0).font(.callout).foregroundStyle(.secondary) }
        } else {
          BusyNote(text: "원격의 값을 읽고 있어요").font(.callout)
        }
      }
    }
  }
}
