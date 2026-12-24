import PDDApi
import SwiftUI

/// 고른 기능의 구성요소예요.
struct PartsPage: View {
  let feature: Feature
  @Bindable var desk: MapDesk

  var body: some View {
    PartsBoard(tree: feature.tree.value1, desk: desk)
      .background(Theme.surface)
      .navigationTitle("구성요소")
      .toolbarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem {
          Toggle(
            "연결 모두 보기",
            systemImage: "point.topleft.down.to.point.bottomright.curvepath",
            isOn: $desk.showsAllLinks,
          )
        }
      }
  }
}
