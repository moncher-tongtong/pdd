import PDDApi
import SwiftUI

/// 맵과 맵에서 고른 것의 정의예요.
struct MapScreen: View {
  @Bindable var desk: MapDesk

  var body: some View {
    if let map = desk.map {
      HStack(spacing: 0) {
        VStack(spacing: 0) {
          HStack(spacing: 14) {
            LevelPicker(desk: desk)
            Spacer()
            LinkLegend(sorts: [.flow, .data])
          }
          .padding(.horizontal, 16)
          .padding(.vertical, 8)
          ProblemList(problems: desk.feed.charted?.problems ?? [])
          MapBoard(shape: map.shape(at: desk.level), desk: desk).id(desk.level)
          if let feature = desk.feature {
            Theme.hairline.frame(height: 1)
            HStack(spacing: 14) {
              Text("구성요소").font(.headline)
              Spacer()
              LinkLegend(sorts: [.navigate, .trigger, .data])
              Toggle("연결 모두 보기", isOn: $desk.showsAllLinks).toggleStyle(.checkbox)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            PartsBoard(tree: feature.tree.value1, desk: desk).id(feature.id).frame(height: 250)
          }
        }
        if let picked = desk.picked {
          Theme.hairline.frame(width: 1).ignoresSafeArea()
          MapDetail(target: picked, map: map, desk: desk).frame(width: 320)
        }
      }
      .toolbar { ToolbarItem { TestTime(ranAt: map.ranAt) } }
    } else {
      MapNotice(feed: desk.feed)
    }
  }
}
