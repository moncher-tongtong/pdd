import SwiftUI

/// 할 수 없는 일의 버튼 자리에 놓아요. 누르면 까닭을 보여 줘요.
struct ReasonButton: View {
  let title: String
  let symbol: String
  let reason: String
  @State private var isOpen = false

  var body: some View {
    Button(title, systemImage: symbol) { isOpen.toggle() }
      .labelStyle(.iconOnly)
      .buttonStyle(.touch(.borderless))
      .tint(.secondary)
      .help(reason)
      .popover(isPresented: $isOpen, arrowEdge: .bottom) {
        Text(reason)
          .fixedSize(horizontal: false, vertical: true)
          .padding(16)
          .frame(width: 260)
          .presentationCompactAdaptation(.popover)
      }
  }
}
