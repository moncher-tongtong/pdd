import SwiftUI

/// 한 자리에 붙은 것을 늘어놓고, 끝에서 새로 더해요.
struct PlanList<Content: View>: View {
  let title: String
  let add: String
  let action: () -> Void
  @ContentBuilder let content: Content

  var body: some View {
    DetailSection(title: title) {
      VStack(spacing: 1) {
        content
        Button(action: action) {
          HStack(spacing: 8) {
            Image(systemName: "plus").glyphColumn(width: 14).accessibilityHidden(true)
            Text(add)
          }
          .foregroundStyle(.secondary)
        }
        .buttonStyle(.quietRow(isSelected: false))
      }
      .padding(.horizontal, -8)
    }
  }
}
