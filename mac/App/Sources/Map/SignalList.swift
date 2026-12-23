import PDDApi
import SwiftUI

/// 플래그나 이벤트를 코드에서 쓴 곳과 함께 적어요. 없으면 아무것도 보이지 않아요.
struct SignalList: View {
  let title: String
  let signals: [Signal]

  var body: some View {
    if !signals.isEmpty {
      DetailSection(title: title) {
        ForEach(signals, id: \.key) { signal in
          VStack(alignment: .leading, spacing: 2) {
            Text(signal.key).font(.callout.monospaced())
            ForEach(signal.uses, id: \.self) { use in
              Text(verbatim: "\(use.file):\(Int(use.line))")
                .font(.subheadline)
                .foregroundStyle(.tertiary)
            }
          }
        }
      }
    }
  }
}
