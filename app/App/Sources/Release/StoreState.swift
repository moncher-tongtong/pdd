import PDDApi
import SwiftUI

/// 마지막으로 본 App Store Connect예요.
struct StoreState: View {
  let store: Components.Schemas.StoreStateDto

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      TextRow(spacing: 6) {
        Text("App Store Connect · \(store.text)").foregroundStyle(.secondary)
        AgoText(date: Date(timeIntervalSince1970: store.at))
      }
      RefusalLabel(reason: store.problem)
    }
    .font(.callout)
  }
}
