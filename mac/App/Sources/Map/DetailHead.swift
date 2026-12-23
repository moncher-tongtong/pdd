import SwiftUI

struct DetailHead: View {
  let kicker: String
  let title: String

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(kicker).font(.callout).foregroundStyle(.secondary)
      Text(title).font(.title2).fontWeight(.semibold)
    }
  }
}
