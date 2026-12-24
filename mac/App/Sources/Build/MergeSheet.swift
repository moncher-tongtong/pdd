import PDDApi
import SwiftUI

/// 앱의 `main`이 바뀌는 일이라 한 번 더 묻고, 사람이 봐야 하는 규칙을 하나씩 짚어 보게 해요.
struct MergeSheet: View {
  let desk: BuildDesk
  let toaster: Toaster
  @State private var seen: Set<String> = []
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      VStack(alignment: .leading, spacing: 6) {
        Text("main에 합칠까요?").font(.title3).fontWeight(.semibold)
        Text("앱의 main이 바뀌고 기능 맵에도 나와요. 그사이 main이 바뀌었으면 다시 검사한 뒤에 합쳐요.")
          .foregroundStyle(.secondary)
          .lineSpacing(3)
      }
      if let rules = desk.build.value?.toSee, !rules.isEmpty {
        VStack(alignment: .leading, spacing: 10) {
          HStack {
            Text("화면에서 다음을 확인했는지 봐요.")
            Spacer()
            Text("\(seen.count) / \(rules.count)").monospacedDigit()
          }
          .font(.callout)
          .foregroundStyle(.secondary)
          ForEach(rules, id: \.self) { rule in
            Toggle(isOn: Binding { seen.contains(rule) } set: { isSeen in
              if isSeen {
                seen.insert(rule)
              } else {
                seen.remove(rule)
              }
            }) {
              Text(rule).fixedSize(horizontal: false, vertical: true)
            }
            .toggleStyle(.checkbox)
          }
        }
        .padding(14)
        .raisedBox()
      }
      RefusalLabel(reason: desk.errand.refusal)
      HStack(spacing: 8) {
        if let branch = desk.build.value?.branch {
          BranchButton(name: branch, toaster: toaster)
        }
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
        Button { Task { await desk.merge() } } label: {
          BusyLabel(title: "합치기", isBusy: desk.errand.running == .merge)
        }
        .buttonStyle(.borderedProminent)
        .keyboardShortcut(.defaultAction)
        .disabled(desk.build.value == nil || desk.errand.running != nil)
      }
    }
    .padding(20)
    .frame(width: 460)
  }
}
