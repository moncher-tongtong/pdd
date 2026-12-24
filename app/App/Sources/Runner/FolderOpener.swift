#if os(macOS)
import SwiftUI

/// 이 Mac에 이을 폴더를 고르는 버튼이에요.
struct FolderOpener: View {
  let title: String
  let target: LinkTarget
  let open: (String) -> Void
  let ask: (AppFolder) -> Void
  @State private var isChoosing = false

  var body: some View {
    Button(title, systemImage: "folder") { isChoosing = true }
      .folderImporter(isPresented: $isChoosing, target: target, open: open, ask: ask)
  }
}
#endif
