#if os(macOS)
import SwiftUI

/// 서버를 띄우지 못한 까닭을 보여 주고 다시 띄우게 해요.
struct ServerTrouble: View {
  let name: String
  let problem: String
  let retry: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      Text("서버를 띄우지 못했어요").font(.title2.weight(.semibold))
      ScrollView {
        Text(problem)
          .font(.callout.monospaced())
          .foregroundStyle(.secondary)
          .textSelection(.enabled)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(14)
      }
      .frame(maxHeight: 260)
      .fixedSize(horizontal: false, vertical: true)
      .background(Theme.raised, in: .rect(cornerRadius: 10))
      Button("다시 띄우기", action: retry).buttonStyle(.borderedProminent)
    }
    .frame(maxWidth: 560)
    .padding(32)
    .navigationTitle(name)
  }
}
#endif
