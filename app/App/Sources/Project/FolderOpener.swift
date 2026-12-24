#if os(macOS)
import SwiftUI

/// 폴더를 골라 이 Mac의 서버에 맡기고 그 프로젝트를 열어요. 서버가 받지 않으면 그 까닭을 버튼 아래에 보여 줘요.
struct FolderOpener<Others: View>: View {
  let title: String
  let workspace: String?
  let open: (WindowPlace) -> Void
  /// 옆에 나란히 놓는 버튼이에요.
  @ContentBuilder let others: Others
  @State private var isChoosing = false
  @State private var errand: Errand<URL> = .init()

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack(spacing: 8) {
        Button(title, systemImage: "folder") { isChoosing = true }
          .buttonStyle(.prominent)
          .disabled(errand.running != nil)
        others
      }
      .controlSize(.large)
      if errand.running != nil {
        HStack(spacing: 8) {
          ProgressView().controlSize(.small)
          Text("폴더를 열고 있어요").foregroundStyle(.secondary)
        }
      }
      RefusalLabel(reason: errand.refusal)
    }
    .folderImporter(isPresented: $isChoosing, workspace: workspace, errand: errand, open: open)
  }
}
#endif
