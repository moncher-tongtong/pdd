import PDDApi
import SwiftUI

/// 맵에서 고른 것의 정의예요. 구성요소까지 골랐으면 그것을 위에 보여 줘요.
struct MapDetail: View {
  let target: MapTarget
  let map: ProductMap
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let desk = project.map
    ScrollView {
      VStack(alignment: .leading, spacing: 22) {
        if let part = desk.part {
          PartDetail(part: part, map: map)
          Divider().overlay(Theme.hairline)
        }
        switch target {
        case .bond(let indices):
          ForEach(indices, id: \.self) { index in
            BondDetail(bond: map.bonds[index], map: map, desk: desk)
          }

        case .node(let key):
          NodeDetail(key: key, map: map, window: window, project: project)
        }
      }
      .textSelection(.enabled)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(18)
    }
    .id(desk.part?.id)
  }
}
