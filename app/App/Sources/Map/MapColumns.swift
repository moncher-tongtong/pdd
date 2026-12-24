import PDDApi
import SwiftUI

/// 맵 옆에 고른 것의 정의를 펼치고, 고른 기능의 구성요소는 아래에 펼쳐요.
struct MapColumns: View {
  let map: ProductMap
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let desk = project.map
    // `inspector`는 밀려 나오는 동안 판이 좁아져서, 고른 것이 가려지지 않게 옮길 자리를 잴 수 없어요.
    HStack(spacing: 0) {
      VStack(spacing: 0) {
        MapTools(desk: desk)
        MapBoard(shape: map.shape(at: desk.level), desk: desk).id(desk.level)
        if let feature = desk.feature {
          FeatureParts(feature: feature, desk: desk)
        }
      }
      if let picked = desk.picked {
        Theme.hairline.frame(width: 1).ignoresSafeArea()
        MapDetail(target: picked, map: map, window: window, project: project)
          .id(picked)
          .frame(width: 320)
      }
    }
    .toolbar { ToolbarItem { TestTime(ranAt: map.ranAt) } }
  }
}
