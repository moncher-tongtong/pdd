import SwiftUI

/// 같은 네트워크에서 PDD를 열어 둔 Mac을 찾아요. 누르면 바로 붙어요.
struct NearbyList: View {
  let open: (WindowPlace) -> Void
  @State private var browser: NearbyBrowser = .init()
  /// 어디에 떠 있는지 묻고 있는 것이에요.
  @State private var opening: NearbyMac.ID?
  @State private var missing: NearbyMac?

  var body: some View {
    NearbyRows(
      macs: browser.macs,
      isBlocked: browser.isBlocked,
      opening: opening,
      missing: missing,
    ) { mac in
      Task { await locate(mac) }
    }
    .task { await browser.run() }
  }

  private func locate(_ mac: NearbyMac) async {
    opening = mac.id
    missing = nil
    let located = await mac.located()
    opening = nil
    if let located {
      open(WindowPlace(server: located))
    } else {
      missing = mac
    }
  }
}
