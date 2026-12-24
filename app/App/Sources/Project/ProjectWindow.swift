import SwiftUI

/// 창 하나예요. 보는 자리를 앱에 알리고, 앱을 다시 켜면 그 자리로 돌아와요.
struct ProjectWindow: View {
  @Binding var place: WindowPlace?
  @State private var id: UUID = .init()
  @Environment(Session.self) private var session
  @Environment(LastPlace.self) private var lastPlace
  @Environment(Notifier.self) private var notifier

  var body: some View {
    ServerWindow(session: session, place: $place)
      .windowSurface()
      .modifier(OpensFromNotices())
      .environment(\.openedPlace, $place)
      .onAppear {
        let start = place ?? lastPlace.resumed()
        place = start
        notifier.places[id] = start
      }
      .onChange(of: place, initial: true) { old, place in
        // 새로 뜬 창은 아직 본 자리가 없을 뿐이라, 마지막에 보던 자리를 지우지 않아요.
        if old != nil || place != nil {
          lastPlace.remember(place)
        }
      }
      .onChange(of: place) { notifier.places[id] = place }
      // 다른 사람이 들어오면 앞사람이 보던 자리가 아니라 그 사람의 목록에서 시작해요.
      .onChange(of: ObjectIdentifier(session.directory)) { place = nil }
      .onDisappear { notifier.places[id] = nil }
  }
}
