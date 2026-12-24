import Testing
@testable import codemap

/// 플래그를 꺼도 갈 수 있는 곳을 끌 수 있다고 하지 않아요.
struct FlagGateTests {
  private static let app = """
    @main
    struct PlanApp: App {
      let model: PlanModel

      var body: some Scene {
        WindowGroup { HomeView(model: model) }
      }
    }

    struct HomeView: View {
      let model: PlanModel

      var body: some View {
        PlanCard(model: model)
        if Flag.plan.isOn {
          Button("Done") { model.finish() }
          Text("Tag").sheet(isPresented: $model.isTagging) { TagPicker(model: model) }
        }
        Button("Done") { model.finish() }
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

  @Test(arguments: [
    ("PlanModel.startOld", "else에 있어요"),
    ("PlanModel.join", "꺼졌을 때 보여요"),
    ("PlanModel.skip", "감싸지 않은 버튼도 불러요"),
    ("PlanModel.load", "화면을 열 때도 다른 메서드를 거쳐 불러요"),
    ("HomeView>Button(Done)", "같은 버튼이 감싸지 않은 자리에도 있어요"),
    ("PlanModel.finish", "같은 버튼이 감싸지 않은 자리에도 있어요"),
    ("TagPicker", "감싸지 않은 자리에서도 띄워요"),
  ])
  func `플래그를 꺼도 갈 수 있으면 끌 수 있다고 하지 않아요`(anchor: String, why: String) {
    #expect(!flagged.contains(anchor), "\(why)")
  }
}
