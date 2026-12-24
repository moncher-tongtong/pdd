import SwiftUI

/// 읽은 파일이나 돌린 명령이에요. 여러 줄이어도 한 줄로 이어서 보여 줘요.
struct ToolText: View {
  let text: String
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    Text(text.split(whereSeparator: \.isNewline).joined(separator: " "))
      .font(.code)
      .foregroundStyle(.secondary)
      .lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
      .truncationMode(.middle)
      .help(text)
  }
}
