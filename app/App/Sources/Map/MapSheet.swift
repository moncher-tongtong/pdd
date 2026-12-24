import PDDApi
import SwiftUI

/// 맵에서 고른 것의 정의를 시트로 보여 줘요. 기능이면 구성요소까지 들어가 봐요.
struct MapSheet: View {
  let map: ProductMap
  let window: WindowDesk
  let project: ProjectDesk
  /// 맵을 남겨 두고 올라오는 높이예요.
  let height: Double
  @Low private var isLow

  var body: some View {
    let desk = project.map
    NavigationStack {
      Group {
        if let picked = desk.picked {
          MapDetail(target: picked, map: map, window: window, project: project).id(picked)
        }
      }
      .toolbar {
        // 낮은 화면에서는 시트가 맵을 다 덮어서 맵을 눌러 닫을 수 없어요.
        if isLow {
          ToolbarItem(placement: .cancellationAction) {
            Button("닫기", systemImage: "xmark") { desk.pick(nil) }
          }
        }
        if let feature = desk.feature {
          ToolbarItem {
            NavigationLink("구성요소") { PartsPage(feature: feature, desk: desk) }
          }
        }
      }
    }
    .presentationDetents([.height(height), .large])
    .presentationBackgroundInteraction(.enabled(upThrough: .height(height)))
    .touchDefaults()
  }
}
