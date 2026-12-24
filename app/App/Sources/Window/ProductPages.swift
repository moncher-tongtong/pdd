import PDDApi
import SwiftUI

/// 프로젝트가 만드는 제품의 기능과 맵, 제품이에요.
struct ProductPages: View {
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let map = project.map.map
    PageRow(page: .features, window: window, count: map?.featureCount ?? 0)
    PageRow(page: .map, window: window)
    ForEach(map?.lines ?? []) { line in
      ProductRows(line: line, window: window, project: project)
    }
  }
}
