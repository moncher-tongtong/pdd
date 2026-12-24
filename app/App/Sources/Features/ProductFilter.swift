import PDDApi
import SwiftUI

/// 사이드바가 없는 배치에서 볼 제품을 추려요.
struct ProductFilter: View {
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let spot = window.root(of: .features)
    if spot.page == .features {
      Menu("제품 추리기", systemImage: "line.3.horizontal.decrease") {
        Picker(
          "제품",
          selection: Binding { spot.item } set: {
            window.go(to: Spot(page: .features, project: project.live.project, item: $0))
          },
        ) {
          Text("모든 제품").tag(String?.none)
          ForEach(project.map.map?.products ?? []) { product in
            Text(product.label).tag(String?.some(product.id))
          }
        }
        .pickerStyle(.inline)
      }
      .symbolVariant(spot.item == nil ? .none : .fill)
    }
  }
}
