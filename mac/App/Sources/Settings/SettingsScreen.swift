import SwiftUI

struct SettingsScreen: View {
  let session: Session

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 28) {
        Text("설정").font(.title.weight(.semibold))
        AccountSettings(session: session)
      }
      .frame(maxWidth: 640, alignment: .leading)
      .padding(.horizontal, 36)
      .padding(.vertical, 24)
      .frame(maxWidth: .infinity)
    }
  }
}
