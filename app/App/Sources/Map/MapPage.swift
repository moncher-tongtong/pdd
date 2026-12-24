import PDDApi
import SwiftUI

/// 탭 배치의 맵이에요. 고른 것의 정의는 맵을 남겨 두고 아래에서 올라오는 시트로 봐요.
struct MapPage: View {
  let map: ProductMap
  let window: WindowDesk
  let project: ProjectDesk
  @State private var height = 0.0

  /// 다른 탭이나 자리로 가거나 새로 올리는 동안에는 고른 것은 남기고 시트만 거둬요.
  private var showsPicked: Bool {
    window.tab == .page(.features) && window.page == .map
      && window.composing == nil && project.map.picked != nil
  }

  var body: some View {
    let desk = project.map
    MapBoard(shape: map.shape(at: desk.level), desk: desk)
      .id(desk.level)
      // 고른 것이 시트에 가리지 않게 판을 시트 위까지만 펴요.
      .padding(.bottom, showsPicked ? height / 2 : 0)
      .onGeometryChange(for: Double.self) { $0.size.height } action: { height = $0 }
      .safeAreaBar(edge: .top) {
        VStack(alignment: .leading, spacing: 0) {
          TestTime(ranAt: map.ranAt).padding(.horizontal, 12)
          MapTools(desk: desk)
        }
      }
      .toolbarTitleDisplayMode(.inline)
      .sheet(isPresented: Binding { showsPicked } set: { isPresented in
        if !isPresented, showsPicked {
          desk.pick(nil)
        }
      }) {
        MapSheet(map: map, window: window, project: project, height: height / 2)
      }
  }
}
