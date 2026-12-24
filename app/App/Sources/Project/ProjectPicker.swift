import SwiftUI

/// 열 프로젝트를 골라요. 서버를 띄울 수 있는 기기에서는 앱의 저장소 폴더를 열고, 어디서나 떠 있는 서버에 붙어요.
struct ProjectPicker: View {
  #if os(macOS)
  private static let guide = "앱의 저장소 폴더를 열거나, 떠 있는 PDD 서버에 연결해요."
  #else
  private static let guide = "떠 있는 PDD 서버의 주소를 적어요."
  #endif

  let open: (WindowPlace) -> Void
  @Environment(Servers.self) private var servers
  @State private var isEnteringAddress = false

  var body: some View {
    CenteredForm(width: 440, spacing: 22) {
      VStack(alignment: .leading, spacing: 6) {
        Text("프로젝트 열기").font(.title.weight(.semibold))
        Text(Self.guide).foregroundStyle(.secondary)
      }
      #if os(macOS)
      FolderOpener(title: "폴더 열기", workspace: nil, open: open) {
        Button("서버에 연결", systemImage: "network") { isEnteringAddress = true }
          .popover(isPresented: $isEnteringAddress, arrowEdge: .bottom) {
            AddressForm(open: open).padding(14)
          }
      }
      #else
      AddressForm(open: open)
      #endif
      ForEach(servers.recent, id: \.server) { place in
        KnownServer(server: place.server, open: open)
      }
      NearbyList(open: open)
    }
    .navigationTitle("PDD")
  }
}
