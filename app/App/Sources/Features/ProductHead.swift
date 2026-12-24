import PDDApi
import SwiftUI

/// 추려 보는 제품이 무엇을 풀고, 그 제품군이 무엇을 이루려는지예요.
struct ProductHead: View {
  let product: Components.Schemas.ProductViewDto
  let window: WindowDesk
  let project: ProjectDesk
  @Narrow private var isNarrow

  private var line: Components.Schemas.LineDto? {
    project.map.map?.lines.first { $0.id == product.line }
  }

  var body: some View {
    let layout = isNarrow
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(alignment: .top, spacing: 32))
    layout {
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
      .frame(maxWidth: .infinity, alignment: .leading)
      Button("맵에서 보기") { window.open("product:\(product.id)", on: .map) }
        .buttonStyle(.pill(isSelected: false))
        .fixedSize()
    }
    .padding(.horizontal, 20)
    .padding(.vertical, 12)
  }
}
