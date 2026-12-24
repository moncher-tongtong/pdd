import PDDApi
import SwiftUI

/// 역할에게 넘길 결정을 새로 적어요. 고른 역할마다 1명이 결정하는 것으로 시작해요.
struct NewPolicyForm: View {
  let roles: [Role]
  let desk: TeamDesk
  @State private var label = ""
  @State private var when = ""
  @State private var deciders: Set<String> = []
  @Environment(\.dismiss) private var dismiss

  private var isSaving: Bool {
    desk.isSaving(.newPolicy)
  }

  private var canAdd: Bool {
    !label.isBlank && !when.isBlank && !deciders.isEmpty && !isSaving
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("결정 더하기").font(.title2.weight(.semibold))
      VStack(alignment: .leading, spacing: 10) {
        TextField("결정 이름", text: $label, prompt: Text("결정 이름. 예: 디자인")).fieldBox()
        TextField(
          "언제 넘기나요",
          text: $when,
          prompt: Text("언제 넘기나요. 예: 모든 화면에 걸리는 색이나 글꼴을 바꾸는 것"),
          axis: .vertical,
        )
        .lineLimit(2 ... 6)
        .fieldBox()
      }
      .textFieldStyle(.plain)
      .onSubmit(add)
      VStack(alignment: .leading, spacing: 8) {
        Text("결정할 역할").font(.callout).foregroundStyle(.secondary)
        WrapLayout {
          ForEach(roles, id: \.id) { role in
            Button(role.label) { deciders.formSymmetricDifference([role.id]) }
              .buttonStyle(.pill(isSelected: deciders.contains(role.id)))
          }
        }
      }
      RefusalLabel(reason: desk.refusals[.newPolicy])
      HStack {
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
          .disabled(isSaving)
        Button(action: add) { BusyLabel(title: "더하기", isBusy: isSaving) }
          .buttonStyle(.borderedProminent)
          .keyboardShortcut(.defaultAction)
          .disabled(!canAdd)
      }
    }
    .padding(24)
    .frame(width: 440)
    .interactiveDismissDisabled(isSaving)
    .onAppear { desk.dismissRefusal(.newPolicy) }
  }

  private func add() {
    guard canAdd else { return }
    let needs = roles.map(\.id).filter(deciders.contains)
      .map { Components.Schemas.NeedDto(role: $0, count: 1) }
    Task {
      if await desk.add(.init(label: label, when: when, needs: needs)) {
        dismiss()
      }
    }
  }
}
