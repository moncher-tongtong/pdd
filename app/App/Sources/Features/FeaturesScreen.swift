import PDDApi
import SwiftUI

/// 제품에 있는 기능을 규칙이 지켜지는지에 따라 묶어 보여 줘요. 누르면 기능 맵에서 열어요.
struct FeaturesScreen: View {
  let window: WindowDesk
  let project: ProjectDesk
  let productId: String?

  /// 추려 보는 제품이에요.
  private var product: Components.Schemas.ProductViewDto? {
    project.map.map?.products.first { $0.id == productId }
  }

  private var groups: [ListGroup<FeatureEntry>] {
    (project.map.map?.roster ?? []).compactMap { group in
      let features = group.features
        .filter { product == nil || $0.product.id == product?.id }
        .map { FeatureEntry(feature: $0, state: group.state.value1) }
      return features.isEmpty ? nil : ListGroup(title: group.state.value1.label, items: features)
    }
  }

  var body: some View {
    Group {
      if let map = project.map.map {
        VStack(spacing: 0) {
          if window.arrangement == .tabs {
            TestTime(ranAt: map.ranAt)
              .frame(maxWidth: .infinity, alignment: .leading)
              .padding(.horizontal, 12)
              .padding(.bottom, 8)
          }
          if let product {
            ProductHead(product: product, window: window, project: project)
          }
          GroupedList(groups, last: project.map.feature?.id) { entry in
            window.open(entry.id, on: .map)
          } row: { entry in
            FeatureRow(entry: entry, showsProduct: product == nil)
          } actions: { entry in
            if let place = project.map.place(.feature, entry.id) {
              Button("아이디어 올리기", systemImage: Page.ideas.symbol) {
                window.composing = Composing(kind: .idea, place: place)
              }
              Button("작업 바로 시작", systemImage: "hammer") {
                window.composing = Composing(kind: .work, place: place)
              }
            }
          }
          .id(product?.id)
        }
      } else {
        MapNotice(feed: project.map.feed)
      }
    }
    .navigationTitle(product?.label ?? Page.features.title)
    .toolbar {
      if
        window.arrangement == .sidebar,
        let charted = project.map.feed.value,
        let map = charted.map?.value1
      {
        ToolbarItemGroup {
          MapNote(problems: charted.problems, isBrief: false)
          TestTime(ranAt: map.ranAt)
        }
      }
    }
  }
}
