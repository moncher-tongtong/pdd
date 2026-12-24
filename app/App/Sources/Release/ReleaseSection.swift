import SwiftUI

/// 배포 화면의 한 묶음이에요.
struct ReleaseSection<Rows: View>: View {
  let title: String
  var note: String?
  @ContentBuilder let rows: Rows

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      VStack(alignment: .leading, spacing: 2) {
        Text(title).font(.headline).accessibilityAddTraits(.isHeader)
        if let note {
          Text(note).font(.callout).foregroundStyle(.secondary)
        }
      }
      SettingsCard { rows }
    }
  }
}
