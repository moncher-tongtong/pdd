import PDDApi
import SwiftUI

/// 앱의 `main`이 바뀌는 일이라 한 번 더 묻고, 사람이 봐야 하는 규칙을 하나씩 짚어 보게 해요.
struct MergeSheet: View {
  /// 합치면 무엇이 달라지는지예요.
  static let consequence = "합치면 앱의 main이 바뀌고 구현한 내용이 기능 맵에도 나와요. 그사이 main이 바뀌었으면 다시 검사한 뒤에 합쳐요."

  let desk: BuildDesk
  let toaster: Toaster
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    SheetForm(width: 560) {
      VStack(alignment: .leading, spacing: 6) {
        Text("main에 합칠까요?").font(.title3).fontWeight(.semibold)
        Text(Self.consequence)
          .foregroundStyle(.secondary)
          .lineSpacing(3)
      }
      if let rules = desk.build.value?.toSee, !rules.isEmpty {
        ScreenRules(rules: rules, desk: desk, maxHeight: 560)
      }
      RefusalLabel(reason: desk.errand.refusal)
    } actions: {
      HStack(spacing: 8) {
        WideOnly {
          if let branch = desk.build.value?.branch {
            BranchButton(name: branch, toaster: toaster)
          }
          if let pull = desk.build.value?.pull {
            PullLink(address: pull)
          }
        }
        Spacer()
        Button("취소", role: .cancel) { dismiss() }
          .keyboardShortcut(.cancelAction)
        Button { Task { await desk.merge() } } label: {
          BusyLabel(title: "합치기", isBusy: desk.errand.running == .merge)
        }
        .buttonStyle(.prominent)
        .keyboardShortcut(.defaultAction)
        .disabled(desk.build.value == nil || desk.errand.running != nil)
      }
    }
  }
}
