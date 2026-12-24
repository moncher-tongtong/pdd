import SwiftUI

/// 누르면 글을 복사하고, 복사했다고 버튼에 바로 보여 줘요.
struct CopyButton: View {
  let text: String
  @State private var isCopied = false

  var body: some View {
    Button(
      isCopied ? "복사했어요" : "복사",
      systemImage: isCopied ? "checkmark" : "doc.on.doc",
    ) {
      Pasteboard.copy(text)
      isCopied = true
    }
  }
}
