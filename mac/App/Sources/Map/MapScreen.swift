import PDDApi
import SwiftUI

/// 맵과 맵에서 고른 것의 정의예요. J와 K로 노드를 차례로 고르고 Esc로 고른 것을 놓아요.
struct MapScreen: View {
  let workspace: Workspace

  var body: some View {
    let desk = workspace.map
    Group {
      if let map = desk.map {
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
            MapDetail(target: picked, map: map, workspace: workspace).id(picked).frame(width: 320)
          }
        }
        .toolbar { ToolbarItem { TestTime(ranAt: map.ranAt) } }
        .onKey { key in
          switch key {
          case "j": desk.step(by: 1)
          case "k": desk.step(by: -1)
          case .escape: desk.pick(nil)
          default: return false
          }
          return true
        }
        .task { await desk.flags.follow(workspace.live) }
        .task { await desk.metrics.follow(workspace.live) }
      } else {
        MapNotice(feed: desk.feed)
      }
    }
    .navigationTitle(Page.map.title)
  }
}
