import Foundation

extension String {
  /// 굵은 글씨와 코드 같은 꾸밈만 읽고, 줄바꿈은 적힌 그대로 둬요.
  var inlineMarkdown: AttributedString {
    let options = AttributedString.MarkdownParsingOptions(
      interpretedSyntax: .inlineOnlyPreservingWhitespace
    )
    return (try? AttributedString(markdown: self, options: options)) ?? AttributedString(self)
  }
}
