import SwiftUI

struct DetailSection<Content: View>: View {
  let title: String
  @ContentBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(title).font(.callout).fontWeight(.medium).foregroundStyle(.secondary)
      content
    }
  }
}
