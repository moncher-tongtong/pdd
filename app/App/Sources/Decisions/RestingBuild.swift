import PDDApi
import SwiftUI

/// 구현을 저절로 이어 가지 못한 까닭과, 합치기 전에 사람이 봐야 하는 화면이에요.
struct RestingBuild: View {
  /// 까닭이 이보다 여러 줄이면 도구의 말을 접어 둬요.
  private static let longest = 8

  let reason: String
  let decision: Decision
  let window: WindowDesk
  let project: ProjectDesk
  @State private var isOpen = false

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Label(
        decision.kind == .merge ? "아직 합치지 않은 이유" : "멈춘 이유",
        systemImage: decision.kind.symbol,
      )
      .font(.callout)
      .foregroundStyle(Theme.waiting)
      if reason.split(whereSeparator: \.isNewline).count > Self.longest {
        ReasonText(text: reason.firstLine)
        FoldedStep(text: "자세한 기록", isOpen: isOpen) { isOpen.toggle() } detail: {
          CodeText(text: String(reason.dropFirst(reason.firstLine.count + 1)))
        }
      } else {
        ReasonText(text: reason)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(16)
    .raisedBox()
    if decision.kind == .merge {
      let desk = project.requestDesk.build(of: decision.requestId)
      if let rules = decision.toSee, !rules.isEmpty {
        ScreenRules(rules: rules, desk: desk)
      }
      VStack(alignment: .leading, spacing: 10) {
        Text(MergeSheet.consequence).foregroundStyle(.secondary).lineSpacing(3)
        if let branch = desk.build.value?.branch {
          BranchButton(name: branch, toaster: window.toaster)
        }
        if let pull = desk.build.value?.pull {
          PullLink(address: pull)
        }
      }
      .task { await desk.build.follow(project.live) }
    } else {
      Text("구현을 계속하면 지금까지 구현한 코드에서 시작해요. 고칠 방향을 알면 ‘수정 요청하기’를 눌러 적어 주세요.")
        .foregroundStyle(.secondary)
        .lineSpacing(3)
    }
  }
}
