import PDDApi
import SwiftUI

/// PRD의 칸을 모두 고치는 양식이에요.
struct PrdForm: View {
  let editing: PrdEditing
  let desk: PrdDesk
  @Narrow private var isNarrow

  /// 저장하거나 그만두면 고치던 것이 사라져서, 화면이 바뀌기 전까지는 마지막 것을 보여 줘요.
  private var draft: Binding<PrdDraft> {
    Binding { desk.editing?.draft ?? editing.draft } set: { desk.editing?.draft = $0 }
  }

  var body: some View {
    let ruleLine = isNarrow
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 0))
      : AnyLayout(WrapRow(alignment: .top))
    VStack(alignment: .leading, spacing: 28) {
      field(.can, draft.can, prompt: "누가 무엇을 할 수 있게 되는지 적어 주세요")
      field(.hypothesis, draft.hypothesis, prompt: "구현하면 무엇이 달라질지 적어 주세요")
      rows(.rules, draft.rules, blank: .init(text: "", check: .init(value1: .test))) { rule in
        ruleLine {
          TextField("꼭 지켜야 하는 것", text: rule.text, axis: .vertical).fieldBox()
            .frame(minWidth: 160)
          Picker("확인하는 방법", selection: rule.check.value1) {
            ForEach(RuleCheck.allCases, id: \.self) { Text($0.label) }
          }
          .menuLine()
          .padding(.top, 4)
        }
      }
      rows(.screens, draft.screens, blank: .init()) { screen in
        VStack(alignment: .leading, spacing: 8) {
          TextField("화면 이름", text: screen.label).fieldBox()
          TextField("화면 위치", text: screen.place, axis: .vertical).fieldBox()
          EditRows(title: "상황별 모습", rows: screen.states, blank: "") { state in
            TextField("상황별 모습", text: state, axis: .vertical).fieldBox()
          }
          .padding(.leading, 16)
        }
        .padding(.bottom, 12)
      }
      lines(.excluded, draft.excluded)
      lines(.events, draft.events)
      field(.uncounted, draft.uncounted, prompt: "측정할 행동이 없을 때만 적어 주세요")
      rows(.decided, draft.decided, blank: .init(question: "", answer: "")) { decision in
        VStack(spacing: 8) {
          TextField("질문", text: decision.question, axis: .vertical).fieldBox()
          TextField("답", text: decision.answer, axis: .vertical).fieldBox()
        }
        .padding(.bottom, 12)
      }
      lines(.left, draft.open)
    }
    .textFieldStyle(.plain)
  }

  private func field(_ part: PrdPart, _ text: Binding<String>, prompt: String) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      PrdHeading(part: part)
      TextField(part.title, text: text, prompt: Text(prompt), axis: .vertical).fieldBox()
    }
  }

  private func lines(_ part: PrdPart, _ lines: Binding<[PrdDraft.Row<String>]>) -> some View {
    rows(part, lines, blank: "") { line in
      TextField(part.title, text: line, axis: .vertical).fieldBox()
    }
  }

  private func rows<Value: Equatable>(
    _ part: PrdPart,
    _ rows: Binding<[PrdDraft.Row<Value>]>,
    blank: Value,
    @ContentBuilder fields: @escaping (Binding<Value>) -> some View,
  ) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      PrdHeading(part: part)
      EditRows(title: part.title, rows: rows, blank: blank, fields: fields)
    }
  }
}
