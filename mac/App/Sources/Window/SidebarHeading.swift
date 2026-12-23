import SwiftUI

struct SidebarHeading: View {
  let title: String

  var body: some View {
    Text(title)
      .font(.subheadline)
      .foregroundStyle(.secondary)
      .padding(.horizontal, 8)
      .padding(.top, 14)
      .padding(.bottom, 3)
      .accessibilityAddTraits(.isHeader)
  }
}
