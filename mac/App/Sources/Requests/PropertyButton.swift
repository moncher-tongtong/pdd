import SwiftUI

/// 속성의 줄과 나란히 놓는 버튼이에요.
struct PropertyButton: View {
  let title: String
  let symbol: String
  let isBusy: Bool
  let perform: () async -> Void

  var body: some View {
    Button { Task { await perform() } } label: {
      HStack(spacing: 10) {
        Image(systemName: symbol).glyphColumn(width: 18).accessibilityHidden(true)
        BusyLabel(title: title, isBusy: isBusy)
      }
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
