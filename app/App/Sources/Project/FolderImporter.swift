#if os(macOS)
import SwiftUI
import UniformTypeIdentifiers

extension View {
  /// 폴더를 고르게 하고, 고른 폴더를 이 Mac의 서버에 맡겨서 그 프로젝트를 열어요.
  func folderImporter(
    isPresented: Binding<Bool>,
    errand: Errand<URL>,
    open: @escaping (WindowPlace) -> Void,
  ) -> some View {
    modifier(FolderImporter(isPresented: isPresented, errand: errand, open: open))
  }
}

private struct FolderImporter: ViewModifier {
  let isPresented: Binding<Bool>
  let errand: Errand<URL>
  let open: (WindowPlace) -> Void
  /// 골라서 맡기고 있는 폴더예요.
  @State private var folder: URL?
  @Environment(LocalServer.self) private var local
  @Environment(Servers.self) private var servers

  func body(content: Content) -> some View {
    content
      .fileImporter(isPresented: isPresented, allowedContentTypes: [.folder]) { result in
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
