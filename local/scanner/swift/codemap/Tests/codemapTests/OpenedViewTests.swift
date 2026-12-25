import Testing
@testable import codemap

/// 시트나 `navigationDestination`처럼 따로 띄우는 뷰와 그 뷰로 가는 길을 읽어요.
struct OpenedViewTests {
  private static let app = """
    @main
    struct DiaryApp: App {
      let model: AppModel

      var body: some Scene {
        WindowGroup {
          if model.isIn { DiaryView(model: model.diary) } else { LoginView(model: model.login) }
        }
      }
    }

    struct DiaryView: View {
      let model: DiaryModel

      var body: some View {
        VStack {
          NoteList(model: model)
          if Flag.share.isOn {
            Button("Share") { model.share() }
              .sheet(isPresented: $model.isSharing) { ShareView(model: model.sharing) }
            TextField("Tag", text: $model.tag).onSubmit { model.addTag() }
            Button("Add") { model.addTag() }
          }
          if Flag.folders.isOn { FolderRows(model: model.folder) }
        }
        .sheet(isPresented: $model.isOut) { LoginView(model: model.login) }
      }
    }

    struct NoteList: View {
      let model: DiaryModel

      var body: some View {
        List {
          ForEach(model.names, id: \\.self) { name in Text(name) }
            .onMove { from, place in Task { await model.move(from: from, to: place) } }
            .onDelete(perform: model.remove)
        }
        .refreshable { await model.reload() }
        .navigationDestination(for: Int.self) { id in NotePage(model: model.page) }
        TextField("Find", text: $model.query).onSubmit { model.find() }
        Button("Find") { model.find() }
      }
    }

    struct NotePage: View {
      let model: NotePageModel

      var body: some View {
        Button("Save") { model.save() }
        if let note = model.note.value {
          Button("Delete") { model.save() }.disabled(model.saving.isRunning)
        }
      }
    }

    struct ShareView: View {
      let model: SharingModel

      var body: some View {
        Button("Send") { model.send() }
      }
    }

    struct FolderRows: View {
      let model: FolderModel

      var body: some View {
        FolderRow(model: model)
          .navigationDestination(for: Int.self) { id in FolderPage(model: model.child) }
      }
    }

    struct FolderRow: View {
      let model: FolderModel

      var body: some View {
        DisclosureGroup { FolderRows(model: model) }
      }
    }

    struct FolderPage: View {
      let model: FolderModel

      var body: some View {
        Button("Rename") { model.rename() }
        FolderRows(model: model)
      }
    }

    struct LoginView: View {
      let model: LoginModel

      var body: some View {
        Button("Log in") { model.logIn() }
      }
    }

    final class AppModel {
      var isIn = false
      let diary: DiaryModel = .init()
      let login: LoginModel = .init()
    }

    final class DiaryModel {
      var isSharing = false
      var isOut = false
      var tag = ""
      var query = ""
      var names = [String]()
      let login: LoginModel = .init()
      let page: NotePageModel = .init()
      let sharing: SharingModel = .init()
      let folder: FolderModel = .init()

      func share() {}
      func addTag() {}
      func find() {}
      func move(from: IndexSet, to: Int) async {}
      func remove(at: IndexSet) {}
      func reload() async {}
    }

    final class NotePageModel {
      let note: ApiLoad<Int> = .init()
      let saving = ApiAction()

      func save() {
        saving.run { note.load { 1 } }
      }
    }

    final class SharingModel {
      func send() {}
    }

    final class FolderModel {
      let child: FolderModel = .init()

      func rename() {}
    }

    final class LoginModel {
      func logIn() {}
    }

    enum Flag: String {
      case share
      case folders
    }
    """

  private let structure: Structure = Reader.structure(
    sources: [("App/Sources/DiaryApp.swift", app)],
    tests: [],
  )

  private var kinds: [String: String] {
    Dictionary(uniqueKeysWithValues: structure.nodes.map { ($0.anchor, $0.kind) })
  }

  private func flags(_ anchor: String) -> [String]? {
    structure.nodes.first { $0.anchor == anchor }?.flags
  }

  private func ways(to target: String) -> [String] {
    structure.links.filter { $0.target == target }.map { "\($0.from) \($0.when ?? $0.kind)" }
  }

  @Test
  func `따로 띄우는 뷰는 요소가 아니라 화면이고 시트는 위에 뜨는 화면이에요`() {
    #expect(kinds["NotePage"] == "screen")
    #expect(ways(to: "NotePage") == ["DiaryView>NoteList navigate"])
    #expect(kinds["ShareView"] == "overlay")
    #expect(ways(to: "ShareView") == ["DiaryView navigate"])
    #expect(ways(to: "SharingModel.send") == ["ShareView>Button(Send) 누르면"])
  }

  @Test
  func `앱이 처음 여는 화면은 시트로 띄우는 곳이 있어도 화면이에요`() {
    #expect(kinds["LoginView"] == "screen")
    #expect(ways(to: "LoginView") == ["DiaryApp navigate", "DiaryView navigate"])
  }

  @Test
  func `버튼 없이 끌거나 지우거나 당겨서 부르는 메서드도 처리예요`() {
    #expect(ways(to: "DiaryModel.move") == ["DiaryView>NoteList 끌어 옮기면"])
    #expect(ways(to: "DiaryModel.remove") == ["DiaryView>NoteList 지우면"])
    #expect(ways(to: "DiaryModel.reload") == ["DiaryView>NoteList 당겨서 새로 고치면"])
  }

  @Test(arguments: [
    (#"Text("a").fullScreenCover(isPresented: $isOpen) { Page() }"#, "overlay"),
    (#"Text("a").popover(isPresented: $isOpen) { Page() }"#, "overlay"),
    (#"NavigationLink("a") { Page() }"#, "screen"),
    (#"NavigationLink { Page() } label: { Text("a") }"#, "screen"),
    (#"NavigationLink("a", destination: Page())"#, "screen"),
    (#"NavigationLink { Text("a") } label: { Page() }"#, "element"),
    (#"NavigationLink(value: 1) { Page() }"#, "element"),
    (#"NavigationLink(destination: Text("a")) { Page() }"#, "element"),
    (#"NavigationLink(destination: Text("a"), label: { Page() })"#, "element"),
    (#"Text("a").sheet(isPresented: $isOpen, content: Page.init)"#, "overlay"),
    (#"Text("a").sheet(isPresented: $isOpen) { Text("b").toolbar { Page() } }"#, "element"),
  ])
  func `뷰를 띄우는 방법마다 화면, 위에 뜨는 화면, 요소로 나눠요`(home: String, kind: String) {
    #expect(pageKind(home) == kind)
  }

  @Test(arguments: [
    (#"Text("a").sheet(isPresented: $isOpen) { page }"#, "overlay"),
    (#"Text("a").navigationDestination(for: Int.self) { id in page }"#, "screen"),
    (#"VStack { page; Text("a").sheet(isPresented: $isOpen) { page } }"#, "element"),
    (#"Text("a").sheet(isPresented: $isOpen) { VStack { page; Text("b") } }"#, "element"),
    (#"Text("a").sheet(isPresented: $isOpen) { List(names) { name in page } }"#, "element"),
  ])
  func `헬퍼에 담은 뷰는 헬퍼를 띄우는 자리를 따라 나눠요`(home: String, kind: String) {
    #expect(pageKind(home, "var page: some View { NavigationStack { Page() } }") == kind)
  }

  @Test
  func `서로 부르는 헬퍼에 담은 뷰도 띄우는 자리를 따라 나눠요`() {
    let kind = pageKind(#"Text("a").sheet(isPresented: $isOpen) { page }"#, """
      var page: some View { Group { if isDeep { next } else { Page() } } }
      var next: some View { NavigationStack { page } }
      """)
    #expect(kind == "overlay")
  }

  @Test
  func `띄우는 헬퍼에 나란히 담은 뷰는 저마다 화면이 되지 않아요`() {
    let kind = pageKind(
      #"Text("a").sheet(isPresented: $isOpen) { form }"#,
      #"var form: some View { NavigationStack { Page(); Button("Send") {} } }"#,
    )
    #expect(kind == "element")
  }

  @Test
  func `바깥 노드와 이름이 같은 화면이 있으면 바깥 노드를 만들지 않아요`() {
    #expect(outsideKinds("struct Settings: View { var body: some View { Text(b) } }") == ["screen"])
    #expect(outsideKinds("struct Settings: Codable {}") == ["external"])
  }

  private func outsideKinds(_ settings: String) -> [String] {
    let source = """
      @main struct A: App { var body: some Scene { WindowGroup { Home() } } }
      struct Home: View {
        var body: some View {
          Button("Open") { openURL(URL(string: UIApplication.openSettingsURLString)!) }
            .navigationDestination(for: Int.self) { id in Settings() }
        }
      }
      \(settings)
      """
    return Reader.structure(sources: [("App/Sources/A.swift", source)], tests: [])
      .nodes.filter { $0.name == "Settings" }.map(\.kind)
  }

  private func pageKind(_ home: String, _ helper: String = "") -> String? {
    let source = """
      @main struct A: App { var body: some Scene { WindowGroup { Home() } } }
      struct Home: View {
        var body: some View { \(home) }
        \(helper)
      }
      struct Page: View { var body: some View { Text("b") } }
      """
    return Reader.structure(sources: [("App/Sources/A.swift", source)], tests: [])
      .nodes.first { $0.name == "Page" }?.kind
  }

  @Test
  func `두 노드를 잇는 까닭이 여럿이면 링크 하나에 모아요`() {
    #expect(ways(to: "DiaryModel.find") == ["DiaryView>NoteList 누르면, 입력을 마치면"])
    #expect(ways(to: "NotePage>Button(Delete)") == [
      "NotePageModel.save note 값이 바뀌면, saving 값이 바뀌면"
    ])
    let ends = structure.links.map { [$0.from, $0.target, $0.kind] }
    #expect(Set(ends).count == ends.count)
  }

  @Test
  func `플래그로 감싼 자리에서만 가는 화면과 처리는 그 플래그로 끌 수 있어요`() {
    #expect(flags("ShareView") == ["share"])
    #expect(flags("ShareView>Button(Send)") == ["share"])
    #expect(flags("SharingModel.send") == ["share"])
    #expect(flags("DiaryModel.addTag") == ["share"])
    #expect(flags("NotePage") == nil)
    #expect(flags("LoginView") == nil)
  }

  @Test
  func `자기를 다시 띄우는 화면도 읽고 처음 들어온 길의 플래그를 지켜요`() {
    #expect(ways(to: "FolderPage") == ["DiaryView>FolderRows navigate", "FolderPage navigate"])
    #expect(flags("FolderPage") == ["folders"])
    #expect(flags("FolderModel.rename") == ["folders"])
  }
}
