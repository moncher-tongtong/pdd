import PDDApi
import SwiftUI

/// 만든 것이 확인을 통과하면 바로 배포할지 골라요.
struct DeployToggle: View {
  let request: Request
  let project: ProjectDesk
  @State private var errand: Errand<RequestAction> = .init()
  @Fitted private var iconWidth = 18

  private var blocked: String? {
    request.action(.deploy)?.blocked
  }

  private var isOn: Binding<Bool> {
    Binding { request.deployNow } set: { deployNow in
      Task { await errand.chooseDeploy(deployNow, for: request, of: project) }
    }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Toggle(isOn: isOn) {
        HStack(spacing: 10) {
          Image(systemName: "bolt")
            .glyphColumn(width: 18)
            .foregroundStyle(.secondary)
            .accessibilityHidden(true)
          Text("즉시 배포")
          Spacer()
          if errand.running != nil {
            ProgressView().controlSize(.mini)
          }
        }
      }
      .toggleStyle(.switch)
      .controlSize(.mini)
      .disabled(blocked != nil || errand.running != nil)
      Group {
        Text(blocked ?? "main에 합치면 ‘배포’를 누르지 않아도 자동으로 배포해요. 이 설정을 바꾸면 이미 받은 확정이 취소돼서 다시 확정해야 해요.")
          .foregroundStyle(.secondary)
        RefusalLabel(reason: errand.refusal)
      }
      .font(.subheadline)
      .padding(.leading, iconWidth + 10)
    }
    .padding(.horizontal, 8)
    .padding(.vertical, 6)
  }
}
