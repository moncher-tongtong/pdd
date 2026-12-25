import Testing
@testable import codemap

/// 플래그를 꺼도 갈 수 있는 곳을 끌 수 있다고 하지 않아요.
struct FlagGateTests {
  private static let app = """
    @main
    struct PlanApp: App {
      let model: PlanModel

      var body: some Scene {
        WindowGroup {
          HomeView(model: model)
            .task { model.restore() }
            .modifier(OpensLinks(model: model))
        }
      }
    }

    struct OpensLinks: ViewModifier {
      let model: PlanModel

      func body(content: Content) -> some View {
        content.onOpenURL { _ in model.reopen() }
      }
    }

    struct HomeView: View {
      let model: PlanModel

      var body: some View {
        PlanCard(model: model)
        if Flag.plan.isOn {
          Button("Done") { model.finish() }
          Button("Restore") { model.restore() }
          Button("Reopen") { model.reopen() }
          Text("Tag").sheet(isPresented: $model.isTagging) { TagPicker(model: model) }
          tools
          self.footer
        }
        Button("Done") { model.finish() }
        footer
      }

      private var tools: some View {
        HStack {
          Button("Sort") { model.sort() }
          pin("Pin")
        }
      }

      private var footer: some View {
        Button("Print") { model.print() }
      }

      private func pin(_ title: String) -> some View {
        Button(title) { model.pin() }.sheet(isPresented: $model.isPinning) { PinPicker(model: model) }
      }
    }

    struct PlanCard: View {
      let model: PlanModel

      var body: some View {
        VStack {
          if Flag.plan.isOn {
            Button("Start") { model.start() }
            Button("Skip") { model.skip() }
            Button("Refresh") { model.load() }
            PlanButton(model: model)
          } else {
            Button("Start old") { model.startOld() }
          }
          if !Flag.plan.isOn {
            Button("Try") { model.join() }
          }
          Button("Skip all") { model.skip() }
            .sheet(isPresented: $model.isTagging) { TagPicker(model: model) }
        }
        .task { model.open() }
      }
    }

    struct PlanButton: View {
      let model: PlanModel

      var body: some View {
        Button("Edit") { model.edit() }
          .sheet(isPresented: $model.isEditing) { PlanEditor(model: model) }
      }
    }

    struct PlanEditor: View {
      let model: PlanModel

      var body: some View {
        TextField("Name", text: $model.name)
      }
    }

    struct PinPicker: View {
      let model: PlanModel

      var body: some View {
        Text(model.name)
      }
    }

    struct TagPicker: View {
      let model: PlanModel

      var body: some View {
        Text(model.name)
      }
    }

    final class PlanModel {
      var name = ""
      var isEditing = false
      var isTagging = false

      func open() { load() }
      func load() {}
      func start() {}
      func startOld() {}
      func join() {}
      func skip() {}
      func edit() {}
      func finish() {}
      func sort() {}
      func pin() {}
      func print() {}
      func restore() {}
      func reopen() {}
    }

    enum Flag: String {
      case plan
    }
    """

  private let flagged: Set<String> = Set(
    Reader.structure(sources: [("App/Sources/PlanApp.swift", app)], tests: [])
      .nodes.filter { $0.flags == ["plan"] }.map(\.anchor)
  )

  @Test
  func `플래그로 감싼 자리에서만 부르면 요소 안 뷰에 있어도 그 플래그로 끌 수 있어요`() {
    #expect(flagged.isSuperset(of: ["PlanModel.start", "PlanModel.edit", "PlanEditor"]))
  }

  @Test
  func `플래그로 감싼 자리에서만 쓰는 헬퍼는 그 플래그로 끌 수 있어요`() {
    #expect(flagged.isSuperset(of: ["HomeView>Button(Sort)", "PlanModel.sort"]))
    #expect(flagged.isSuperset(of: ["PlanModel.pin", "PinPicker"]))
  }

  @Test(arguments: [
    ("PlanModel.startOld", "else에 있어요"),
    ("PlanModel.join", "꺼졌을 때 보여요"),
    ("PlanModel.skip", "감싸지 않은 버튼도 불러요"),
    ("PlanModel.load", "화면을 열 때도 다른 메서드를 거쳐 불러요"),
    ("HomeView>Button(Done)", "같은 버튼이 감싸지 않은 자리에도 있어요"),
    ("PlanModel.finish", "같은 버튼이 감싸지 않은 자리에도 있어요"),
    ("TagPicker", "감싸지 않은 자리에서도 띄워요"),
    ("PlanModel.print", "헬퍼를 감싸지 않은 자리에서도 써요"),
    ("PlanModel.restore", "앱의 본문에서도 불러요"),
    ("PlanModel.reopen", "앱의 본문에 붙인 조각도 불러요"),
  ])
  func `플래그를 꺼도 갈 수 있으면 끌 수 있다고 하지 않아요`(anchor: String, why: String) {
    #expect(!flagged.contains(anchor), "\(why)")
  }

  @Test(arguments: [
    ("if Flag.plan.isOn, model.isReady { done }", ""),
    ("if model.isReady && Flag.plan.isOn { done }", ""),
    ("if isShown { done }", """
      extension HomeView { var isShown: Bool { model.isShown } }
      extension PlanModel { var isShown: Bool { flags.isOn(Flag.plan) && isReady } }
      """),
    ("if Flag.plan.isOn { done; Self.row(model) }", """
      extension HomeView {
        static func row(_ model: PlanModel) -> some View { Button("Row") { model.finish() } }
      }
      """),
    ("if Flag.plan.isOn { done }; note", """
      extension HomeView {
        var note: some View { VStack { if let body = model.note { Text(body) } } }
      }
      """),
    ("if isShown { done }", """
      extension HomeView {
        var isShown: Bool {
          guard Flag.plan.isOn else { return false }
          return model.isReady
        }
      }
      """),
    ("card", """
      extension PlanModel { var isShown: Bool { Flag.plan.isOn } }
      extension HomeView {
        var card: some View {
          @Bindable var model = model
          return VStack { if model.isShown { done } }
        }
      }
      """),
  ])
  func `플래그가 켜져야만 참인 조건으로 감싸면 그 플래그로 끌 수 있어요`(home: String, more: String) {
    #expect(isFinishFlagged(home, more))
  }

  @Test(arguments: [
    ("if Flag.plan.isOn == false { done }", ""),
    ("if model.isReady || Flag.plan.isOn { done }", ""),
    ("if Flag.allCases.isEmpty { done }", ""),
    ("if model.isOld { done }", "extension PlanModel { var isOld: Bool { !Flag.plan.isOn } }"),
    ("if model.isShown { done }", """
      extension PlanModel { var isShown: Bool { Flag.plan.isOn || isReady } }
      """),
    ("if Flag.plan.isOn { done }; Text(model.name).onAppear(perform: model.finish)", ""),
    ("if Flag.plan.isOn { done }; Text(model.name).toolbar { Tools(model: model) }", """
      struct Tools: ToolbarContent {
        let model: PlanModel
        var body: some ToolbarContent { ToolbarItem { Button("Tool") { model.finish() } } }
      }
      """),
    ("if Flag.plan.isOn { done }; Text(model.name).modifier(Bar(model: model))", """
      struct Bar: ViewModifier {
        let model: PlanModel
        func body(content: Content) -> some View { content.onTapGesture { model.finish() } }
      }
      """),
    ("Self.row(model); if Flag.plan.isOn { done; ForEach(model.names) { row in Text(row) } }", """
      extension HomeView {
        static func row(_ model: PlanModel) -> some View { Button("Row") { model.finish() } }
      }
      """),
    (
      "HomeView.row(model); if Flag.plan.isOn { done; ForEach(model.names) { row in Text(row) } }",
      """
      extension HomeView {
        static func row(_ model: PlanModel) -> some View { Button("Row") { model.finish() } }
      }
      """,
    ),
    ("done", """
      extension HomeView {
        func note(_ body: String) -> some View { VStack { if Flag.plan.isOn { Text(body) } } }
      }
      """),
    ("if canAdd { done }", """
      extension HomeView { var canAdd: Bool { model.hasRoom(isPremium: Flag.plan.isOn) } }
      extension PlanModel {
        func hasRoom(isPremium: Bool) -> Bool { names.count < (isPremium ? 100 : 3) }
      }
      """),
    ("if plans.isEmpty { done }", """
      extension HomeView { var plans: [String] { model.names.filter { _ in Flag.plan.isOn } } }
      """),
    ("if isShown { done }", """
      extension HomeView {
        var isShown: Bool { if Flag.plan.isOn { false } else { true } }
      }
      """),
    ("if isShown(model.name) { done }", """
      extension HomeView {
        func isShown(_ count: Int) -> Bool { Flag.plan.isOn }
        func isShown(_ name: String) -> Bool { !name.isEmpty }
      }
      """),
    ("ForEach(model.names) { isShown in if isShown { done } }", """
      extension HomeView { var isShown: Bool { Flag.plan.isOn } }
      """),
    ("card(true)", """
      extension HomeView {
        var isShown: Bool { Flag.plan.isOn }
        func card(_ isShown: Bool) -> some View { VStack { if isShown { done } } }
      }
      """),
    ("if Flag.plan.isOn { done }; debugCard", """
      extension HomeView {
      #if DEBUG
        var debugCard: some View { done }
      #endif
      }
      """),
  ])
  func `플래그가 꺼져도 부르는 자리가 있으면 끌 수 있다고 하지 않아요`(home: String, more: String) {
    #expect(!isFinishFlagged(home, more))
  }

  @Test(arguments: [
    ("", """
      struct Loader {
        let model: PlanModel
        init(model: PlanModel) { self.model = model; model.finish() }
      }
      """),
    ("", """
      struct Loader {
        let model: PlanModel
        var count = 0 { didSet { model.finish() } }
      }
      """),
    ("", """
      final class AppDelegate: NSObject, UIApplicationDelegate {
        var model: PlanModel?
        func applicationDidBecomeActive(_ application: UIApplication) { model?.finish() }
      }
      """),
    ("Text(model.name).tracked(model)", """
      extension View {
        func tracked(_ model: PlanModel) -> some View { onAppear { model.finish() } }
      }
      """),
    ("Other()", """
      struct Other: View {
        @Environment(PlanModel.self) private var model
        var body: some View { Button("Other") { model.finish() } }
      }
      """),
    ("Other(model: model)", """
      struct Other: View {
        let model: PlanModel
        var body: some View { HomeView.row(model) }
      }
      extension HomeView {
        static func row(_ model: PlanModel) -> some View { Button("Row") { model.finish() } }
        var rows: some View { VStack { if Flag.plan.isOn { HomeView.row(model) } } }
      }
      """),
    ("Canvas(model: model)", """
      struct Canvas: UIViewRepresentable {
        let model: PlanModel
        func makeUIView(context: Context) -> UIView {
          let view = UIView()
          if Flag.plan.isOn { updateUIView(view, context: context) }
          return view
        }
        func updateUIView(_ view: UIView, context: Context) { model.finish() }
      }
      """),
    (#"Button("Save") { model.save() }"#, """
      extension PlanModel {
        func save() {
          if Flag.plan.isOn { name = "" }
          finish()
        }
      }
      """),
  ])
  func `감싼 버튼 말고도 부르는 코드가 있으면 끌 수 있다고 하지 않아요`(home: String, more: String) {
    #expect(!isFinishFlagged("if Flag.plan.isOn { done }; \(home)", more))
  }

  @Test
  func `모델이 만들어 띄우는 화면은 끌 수 있다고 하지 않아요`() {
    let nodes = nodes("""
      if Flag.plan.isOn { NavigationLink("New") { Editor() } }
      Text("a").navigationDestination(for: Int.self) { id in model.page(id) }
      """, """
        extension PlanModel { @ViewBuilder func page(_ id: Int) -> some View { Editor() } }
        struct Editor: View { var body: some View { Text("b") } }
        """)
    #expect(nodes.contains { $0.anchor == "Editor" && $0.flags == nil })
  }

  @Test
  func `버튼이 읽는 계산 프로퍼티는 처리가 아니에요`() {
    let nodes = nodes(#"Button("Log") { log(model.title) }"#, """
      extension PlanModel { var title: String { name } }
      """)
    #expect(!nodes.contains { $0.anchor == "PlanModel.title" })
  }

  @Test
  func `다른 코드가 부르지 않으면 감싼 버튼이 부르는 처리는 끌 수 있어요`() {
    #expect(isFinishFlagged("if Flag.plan.isOn { done }", ""))
  }

  private func isFinishFlagged(_ home: String, _ more: String) -> Bool {
    nodes(home, more).first { $0.anchor == "PlanModel.finish" }?.flags != nil
  }

  private func nodes(_ home: String, _ more: String) -> [Structure.Node] {
    let source = """
      @main struct A: App {
        let model: PlanModel
        var body: some Scene { WindowGroup { HomeView(model: model) } }
      }
      struct HomeView: View {
        let model: PlanModel
        var body: some View { VStack { \(home) } }
        private var done: some View { Button("Done") { model.finish() } }
      }
      final class PlanModel {
        let flags: any RemoteFlags
        var isReady = false
        var name = ""
        var names = [String]()
        var note: String?
        func finish() {}
      }
      enum Flag: String, CaseIterable { case plan }
      \(more)
      """
    return Reader.structure(sources: [("App/Sources/A.swift", source)], tests: []).nodes
  }
}
