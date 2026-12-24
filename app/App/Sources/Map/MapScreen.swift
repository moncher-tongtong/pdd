import PDDApi
import SwiftUI

/// 맵과 맵에서 고른 것의 정의예요. J와 K로 노드를 차례로 고르고 Esc로 고른 것을 놓아요.
struct MapScreen: View {
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let desk = project.map
    Group {
      if let map = desk.map {
        Group {
          switch window.arrangement {
          case .sidebar: MapColumns(map: map, window: window, project: project)
          case .tabs: MapPage(map: map, window: window, project: project)
          }
        }
        .onKey { key in
          switch key {
          case "j": desk.step(by: 1)
          case "k": desk.step(by: -1)
          case .escape: desk.pick(nil)
          default: return false
          }
          return true
        }
        .task { await desk.flags.follow(project.live) }
        .task { await desk.metrics.follow(project.live) }
      } else {
        MapNotice(feed: desk.feed)
      }
    }
    .navigationTitle(Page.map.title)
  }
}
