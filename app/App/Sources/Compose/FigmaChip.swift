import SwiftUI

/// 참고할 Figma 화면의 주소를 붙이거나 떼요.
struct FigmaChip: View {
  @Binding var address: String
  @State private var isWriting = false

  var body: some View {
    HStack(spacing: 4) {
      Button { isWriting = true } label: {
        Chip(text: address.isBlank ? "Figma 주소 추가하기" : address, symbol: "link")
          .truncationMode(.middle)
          .frame(maxWidth: 260, alignment: .leading)
          .fixedSize()
      }
      .buttonStyle(.touch(.plain))
      .popover(isPresented: $isWriting, arrowEdge: .bottom) {
        VStack(alignment: .leading, spacing: 8) {
          TextField(
            "Figma 주소",
            text: $address,
            prompt: Text("https://www.figma.com/design/…"),
          )
          .textFieldStyle(.plain)
          .fieldBox()
          .onSubmit { isWriting = false }
          Text("참고할 디자인이 있으면 Figma 주소를 추가해 주세요.")
            .font(.callout)
            .foregroundStyle(.secondary)
        }
        .padding(14)
        .frame(width: 380)
        .presentationCompactAdaptation(.popover)
      }
      if !address.isBlank {
        DetachButton(title: "Figma 주소 지우기") { address = "" }
      }
    }
  }
}
