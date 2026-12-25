import Api
import SwiftUI

/// 시나리오 도구가 다룰 줄 알아야 하는 것을 하나씩 담은 화면의 목록이에요.
struct Bench: View {
  let chat: any ChatApi
  let push: Push
  let link: String
  @State private var visits = 0
  @Environment(\.scenePhase) private var phase

  var body: some View {
    NavigationStack {
      List {
        NavigationLink("고르기") { EveryPicker() }
        NavigationLink("지도") { ZoomingMap() }
        NavigationLink("그리기") { Drawing() }
        NavigationLink("카메라") { Scanner(camera: LiveCamera()) }
        NavigationLink("대화") { Chat(api: chat) }
        NavigationLink("가게") { Shopfront() }
        NavigationLink("겹치기") { Layers() }
        NavigationLink("진열장") { Shelves() }
        NavigationLink("고르는 목록") { Choosing() }
        NavigationLink("허락") { Permissions(place: LivePlace()) }
        Text("연 알림 \(push.opened)")
        Text("연 링크 \(link)")
        Text("돌아온 횟수 \(visits)")
      }
      .navigationTitle("나머지")
    }
    .onChange(of: phase) { old, _ in
      if old == .background {
        visits += 1
      }
    }
  }
}
