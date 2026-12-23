import PDDApi
import SwiftUI

/// 역할에게 넘기는 결정 하나예요.
struct PolicyCard: View {
  let policy: Policy
  let roles: [Role]
  let desk: TeamDesk
  @State private var isRemoving = false

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 8) {
        SavedField(title: "결정 이름", value: policy.label) { label in
          await desk.edit(policy) { $0.label = label }
        }
        .font(.headline)
        SavingMark(isSaving: desk.isSaving(.policy(policy.id)))
        RemoveButton(title: "\(policy.label) 지우기") { isRemoving = true }
      }
      VStack(alignment: .leading, spacing: 2) {
        Text("언제 넘기나요").font(.subheadline).foregroundStyle(.tertiary).padding(.leading, 6)
        SavedField(title: "언제 넘기나요", value: policy.when, axis: .vertical) { when in
          await desk.edit(policy) { $0.when = when }
        }
      }
      WrapLayout {
        ForEach(roles, id: \.id) { role in
          NeedStepper(label: role.label, count: policy.count(of: role.id)) { offset in
            Task { await desk.edit(policy) { $0.change(role.id, by: offset) } }
          }
        }
      }
      .padding(.leading, 6)
      RefusalLabel(reason: desk.refusals[.policy(policy.id)]).padding(.leading, 6)
    }
    .padding(.horizontal, 10)
    .padding(.vertical, 12)
    .background(Theme.raised, in: .rect(cornerRadius: 10))
    .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline) }
    .confirmationDialog("\(policy.label) 결정을 지울까요?", isPresented: $isRemoving) {
      Button("지우기", role: .destructive) { Task { await desk.remove(policy) } }
    } message: {
      Text("이런 일이 나와도 역할에게 넘기지 않고 이야기하는 사람끼리 정해요.")
    }
  }
}
