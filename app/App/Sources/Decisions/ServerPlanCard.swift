import PDDApi
import SwiftUI

/// AI가 정한 앱의 서버 구성과 거기에 들 비용이에요. 바뀐 것에는 앞의 값을 함께 보여 줘요.
struct ServerPlanCard: View {
  let plan: Components.Schemas.ServerPlanDto
  @Narrow private var isNarrow

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      VStack(alignment: .leading, spacing: 6) {
        Text("예상 비용").font(.callout).foregroundStyle(.secondary)
        Text(plan.monthly).font(.title2.weight(.semibold)).monospacedDigit()
        previous(plan.monthlyBefore)
      }
      .accessibilityElement(children: .combine)
      Divider()
      Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 20, verticalSpacing: 12) {
        ForEach(plan.rows, id: \.label) { row in
          let line = Group {
            Text(row.label).foregroundStyle(.secondary)
            VStack(alignment: .leading, spacing: 3) {
              Text(row.value)
              previous(row.before)
            }
          }
          Group {
            if isNarrow {
              VStack(alignment: .leading, spacing: 3) { line }
            } else {
              GridRow { line }
            }
          }
          .accessibilityElement(children: .combine)
        }
      }
      Divider()
      VStack(alignment: .leading, spacing: 6) {
        Label("AI가 이렇게 정한 이유", systemImage: "sparkle")
          .font(.callout)
          .foregroundStyle(.secondary)
        Text(plan.why).lineSpacing(3)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(16)
    .raisedBox()
    Text(
      "확정하면 이 기능을 배포할 때 서버도 이 구성으로 배포해요. 비용은 연결한 Fly.io 계정으로 청구돼요. 실제 비용은 쓴 만큼 달라져요."
    )
    .foregroundStyle(.secondary)
    .lineSpacing(3)
  }

  @ContentBuilder
  private func previous(_ value: String?) -> some View {
    if let value {
      Text("전에는 \(value)").font(.callout).foregroundStyle(.secondary)
    }
  }
}
