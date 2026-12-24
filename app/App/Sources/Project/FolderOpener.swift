#if os(macOS)
import SwiftUI
import UniformTypeIdentifiers

/// 폴더를 골라 이 Mac의 서버에 맡기고 그 프로젝트를 열어요. 서버가 받지 않으면 그 까닭을 버튼 아래에 보여 줘요.
struct FolderOpener<Others: View>: View {
  let title: String
  let open: (WindowPlace) -> Void
  /// 옆에 나란히 놓는 버튼이에요.
  @ContentBuilder let others: Others
  @State private var isChoosing = false
  /// 골라서 맡기고 있는 폴더예요.
  @State private var folder: URL?
  @State private var errand: Errand<URL> = .init()
  @Environment(LocalServer.self) private var local
  @Environment(Servers.self) private var servers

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
    .fileImporter(isPresented: $isChoosing, allowedContentTypes: [.folder]) { result in
      if case .success(let folder) = result {
        self.folder = folder
      }
    }
    // 서버가 뜨기를 기다리는 사이에 다른 곳을 열었으면, 보던 창을 바꾸지 않아요.
    .task(id: folder) {
      guard let folder else { return }
      await errand.run(folder) {
        let place = try await servers.add(folder, to: local)
        try Task.checkCancellation()
        open(place)
      }
      self.folder = nil
    }
  }
}
#endif
