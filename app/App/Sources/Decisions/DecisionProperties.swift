import PDDApi
import SwiftUI

/// 본문을 읽지 않아도 알 수 있어야 하는 것을 모아 둬요.
struct DecisionProperties: View {
  let decision: Decision
  let window: WindowDesk
  let project: ProjectDesk

  private var product: String? {
    guard let prd = decision.prd, let product = prd.product else { return nil }
    return [prd.line?.label, product.label].compactMap(\.self).joined(separator: " › ")
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 24) {
        PropertyGroup(title: "속성") {
          let glyph = StatusGlyph(decision)
          PropertyLine(title: "상태", value: glyph.label) { glyph }
          PropertyLine(title: "종류", value: decision.topic) {
            Image(systemName: decision.kind == .ask ? "questionmark.bubble" : "checkmark.circle")
              .accessibilityHidden(true)
          }
          PropertyDate(title: "올라온 때", date: decision.createdAt)
          if let product {
            PropertyLine(title: "제품", value: product) {
              Image(systemName: Page.features.symbol).accessibilityHidden(true)
            }
          }
          if decision.kind == .prd {
            PropertyLine(title: "확정할 PRD", value: "PRD 열기") {
              window.openRequest(of: decision)
            } icon: {
              Image(systemName: Page.requests.symbol).accessibilityHidden(true)
            }
          }
          if
            decision.kind == .prd,
            decision.state == .waiting,
            let request = project.request(decision.requestId)
          {
            DeployToggle(request: request, project: project).id(request.id)
          }
        }
        if !decision.needs.isEmpty {
          PropertyGroup(title: "결정할 사람") {
            ForEach(decision.needs, id: \.label) { need in
              PropertyLine(
                title: need.label,
                value: "\(need.label) \(need.done.formatted())/\(need.count.formatted())",
                showsTitle: false,
              ) {
                Avatar(name: need.label)
              }
            }
          }
        }
      }
      .padding(.horizontal, 8)
      .padding(.vertical, 16)
    }
  }
}
