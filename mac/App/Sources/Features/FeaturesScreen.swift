import PDDApi
import SwiftUI

/// 제품에 있는 기능을 규칙이 지켜지는지에 따라 묶어 보여 줘요. 누르면 기능 맵에서 열어요.
struct FeaturesScreen: View {
  let workspace: Workspace

  /// 추려 보는 제품이에요.
  private var product: Components.Schemas.ProductViewDto? {
    workspace.map.map?.products.first { $0.id == workspace.trail.current.item }
  }

  private var groups: [ListGroup<FeatureEntry>] {
    (workspace.map.map?.roster ?? []).compactMap { group in
      let features = group.features
        .filter { product == nil || $0.product.id == product?.id }
        .map { FeatureEntry(feature: $0, state: group.state.value1) }
      return features.isEmpty ? nil : ListGroup(title: group.state.value1.label, items: features)
    }
  }

  var body: some View {
    Group {
      if workspace.map.map == nil {
        MapNotice(feed: workspace.map.feed)
      } else {
        VStack(spacing: 0) {
          if let product {
            ProductHead(product: product, workspace: workspace)
          }
          GroupedList(groups, last: workspace.map.feature?.id) { entry in
            workspace.open(entry.id, on: .map)
          } row: { entry in
            FeatureRow(entry: entry, showsProduct: product == nil)
          }
          .id(product?.id)
        }
      }
    }
    .navigationTitle(product?.label ?? Page.features.title)
    .toolbar {
      if let charted = workspace.map.feed.value, let map = charted.map?.value1 {
        ToolbarItemGroup {
          MapNote(problems: charted.problems, isBrief: false)
          TestTime(ranAt: map.ranAt)
        }
      }
    }
  }
}
