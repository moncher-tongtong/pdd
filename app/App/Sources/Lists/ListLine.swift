import SwiftUI

/// 목록의 한 줄에 놓는 것이에요. 자리가 모자라면 덧붙인 말과 딸린 정보를 제목 아래로 내리고, 글자를 아주 크게 키웠으면 줄 끝의 것까지 내려요.
struct ListLine<Glyph: View, Title: View, Note: View, Details: View, Tail: View>: View {
  @ContentBuilder let glyph: Glyph
  @ContentBuilder let title: Title
  /// 제목 옆에 옅게 덧붙이는 말이에요.
  @ContentBuilder let note: Note
  /// 줄의 오른쪽에 모으는 것이에요.
  @ContentBuilder let details: Details
  /// 줄의 맨 끝에 놓는 것이에요. 좁아도 제목과 나란히 둬요.
  @ContentBuilder let tail: Tail
  @Narrow private var isNarrow
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    if typeSize.isAccessibilitySize {
      HStack(alignment: .firstTextBaseline, spacing: 10) {
        marker
        VStack(alignment: .leading, spacing: 5) {
          title.lineLimit(nil)
          note.font(.callout).lineLimit(3)
          TextRow(spacing: 10) {
            tail
            details
          }
        }
      }
    } else if isNarrow {
      HStack(alignment: .firstTextBaseline, spacing: 10) {
        marker
        VStack(alignment: .leading, spacing: 5) {
          HStack(alignment: .firstTextBaseline, spacing: 10) {
            title.lineLimit(2)
            Spacer(minLength: 0)
            tail
          }
          HStack(spacing: 10) {
            note.font(.callout)
            Spacer(minLength: 0)
            details.layoutPriority(1)
          }
        }
      }
    } else {
      HStack(spacing: 10) {
        glyph
        title.layoutPriority(1)
        note.font(.callout)
        Spacer(minLength: 12)
        details
        tail
      }
    }
  }

  /// 글자가 없는 그림은 밑변이 글의 밑줄에 놓여서 제목보다 떠 보여요.
  private var marker: some View {
    glyph.alignmentGuide(.firstTextBaseline) { $0[.bottom] - 2 }
  }
}
