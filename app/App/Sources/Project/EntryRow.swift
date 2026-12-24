import SwiftUI

/// 들어간 곳의 목록 끝에 흐리게 두는, 다른 데로 가는 줄이에요.
struct EntryRow: View {
  let title: String
  let symbol: String
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 10) {
        Image(systemName: symbol).glyphColumn(width: 18).accessibilityHidden(true)
        Text(title)
      }
      .foregroundStyle(.secondary)
      .padding(.vertical, 3)
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
