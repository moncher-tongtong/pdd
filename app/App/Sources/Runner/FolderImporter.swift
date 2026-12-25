#if os(macOS)
import PDDServerApi
import SwiftUI
import UniformTypeIdentifiers

extension View {
  /// 폴더를 고르게 해요. 앱의 폴더면 `LinkSheet`로 동의를 받게 `ask`에 넘기고, 이미 이은 폴더면 그 프로젝트의 id를 `open`에 넘겨요.
  func folderImporter(
    isPresented: Binding<Bool>,
    target: LinkTarget,
    open: @escaping (String) -> Void,
    ask: @escaping (AppFolder) -> Void,
  ) -> some View {
    modifier(FolderImporter(isPresented: isPresented, target: target, open: open, ask: ask))
  }
}

private struct FolderImporter: ViewModifier {
  let isPresented: Binding<Bool>
  let target: LinkTarget
  let open: (String) -> Void
  let ask: (AppFolder) -> Void
  @State private var errand: Errand<URL> = .init()
  @Environment(Runner.self) private var runner

  func body(content: Content) -> some View {
    content
      .fileImporter(isPresented: isPresented, allowedContentTypes: [.folder]) { result in
        if case .success(let folder) = result {
          Task { await choose(folder) }
        }
      }
      .alert(
        "이 폴더를 연결할 수 없어요",
        isPresented: Binding { errand.refusal != nil } set: { _ in errand.dismissRefusal() },
      ) {
        Button("확인") {}
      } message: {
        Text(errand.refusal ?? "")
      }
  }

  private func choose(_ folder: URL) async {
    await errand.run(folder) {
      let app = try await runner.look(at: folder)
      switch (target, runner.project(at: app.folder)) {
      case (.new, let linked?):
        open(linked.id)

      case (.existing(let project), let linked?) where linked.id != project.id,
           (.mine(let project), let linked?) where linked.id != project.id:
        throw ServerRefusal(errorDescription: "이미 다른 프로젝트에 연결한 폴더예요: \(linked.name)")

      default:
        ask(app)
      }
    }
  }
}
#endif
