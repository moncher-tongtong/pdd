import PDDApi
import SwiftUI

/// 추려 보는 제품이 무엇을 풀고, 그 제품군이 무엇을 이루려는지예요.
struct ProductHead: View {
  let product: Components.Schemas.ProductViewDto
  let workspace: Workspace

  private var line: Components.Schemas.LineDto? {
    workspace.map.map?.lines.first { $0.id == product.line }
  }

  var body: some View {
    HStack(alignment: .top, spacing: 16) {
      VStack(alignment: .leading, spacing: 4) {
        Text(product.problem).lineSpacing(3)
        if let line {
          Text("\(line.label) · \(line.goal)")
            .font(.callout)
            .foregroundStyle(.secondary)
            .lineSpacing(2)
        }
      }
      .textSelection(.enabled)
      Spacer(minLength: 0)
      Button("맵에서 보기") { workspace.open("product:\(product.id)", on: .map) }
        .buttonStyle(.pill(isSelected: false))
        .fixedSize()
    }
    .padding(.horizontal, 20)
    .padding(.vertical, 12)
  }
}
