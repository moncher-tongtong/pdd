import PDDApi
import SwiftUI

/// 맵에서 고른 기능의 구성요소예요.
struct FeatureParts: View {
  let feature: Feature
  @Bindable var desk: MapDesk

  var body: some View {
    Theme.hairline.frame(height: 1)
    HStack(spacing: 14) {
      Text("구성요소").fontWeight(.medium).fixedSize()
      ViewThatFits(in: .horizontal) {
        LinkLegend(sorts: [.navigate, .trigger, .data]).fixedSize()
        Color.clear.frame(width: 0, height: 0)
      }
      .frame(maxWidth: .infinity, alignment: .trailing)
      Toggle("연결 모두 보기", isOn: $desk.showsAllLinks).toggleStyle(.checkbox).fixedSize()
    }
    .padding(.horizontal, 20)
    .frame(minHeight: 36)
    PartsBoard(tree: feature.tree.value1, desk: desk).id(feature.id).frame(height: 250)
  }
}
