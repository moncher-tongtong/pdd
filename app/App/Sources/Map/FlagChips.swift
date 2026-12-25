import SwiftUI

/// 이것을 거두는 플래그예요. 없으면 아무것도 보이지 않아요.
struct FlagChips: View {
  let flags: [String]

  var body: some View {
    ForEach(flags, id: \.self) { flag in
      Label(flag, systemImage: "switch.2")
        .font(.callout.monospaced())
        .foregroundStyle(.secondary)
        .help("플래그로 켜고 끌 수 있어요")
    }
  }
}
