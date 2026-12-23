import Foundation
import Testing
@testable import PDD

struct MarkdownBlockTests {
  private func blocks(_ markdown: String, isWriting: Bool = false) -> [MarkdownBlock] {
    MarkdownBlock.blocks(of: markdown, isWriting: isWriting)
  }

  private func texts(_ blocks: [MarkdownBlock]) -> [String] {
    blocks.map { String($0.text.characters) }
  }

  private func boldTexts(_ blocks: [MarkdownBlock]) -> [String] {
    blocks.flatMap { block in
      block.text.runs
        .filter { $0.inlinePresentationIntent?.contains(.stronglyEmphasized) == true }
        .map { String(block.text[$0.range].characters) }
    }
  }

  @Test
  func `목록은 항목의 첫 문단에만 번호를 붙이고 안의 목록은 더 들여요`() {
    let blocks = blocks("""
      1. 크기를 바꿔요
         - 두 줄이 돼요

         높이도 늘어나요
      2. 남겨요
      """)
    #expect(texts(blocks) == ["크기를 바꿔요", "두 줄이 돼요", "높이도 늘어나요", "남겨요"])
    #expect(blocks.map(\.marker) == ["1.", "•", nil, "2."])
    #expect(blocks.map(\.depth) == [1, 2, 1, 1])
  }

  @Test
  func `코드 묶음은 줄과 기호를 그대로 둬요`() {
    let blocks = blocks("```swift\nlet a = 1\n\n// **굵게** 아님\n```")
    #expect(blocks.map(\.kind) == [.code])
    #expect(texts(blocks) == ["let a = 1\n\n// **굵게** 아님\n"])
  }

  @Test
  func `표의 빈 칸도 자리를 지켜요`() {
    let blocks = blocks("| 크기 | 글자 | 비고 |\n|---|---|---|\n| | 13pt | 처음 값 |")
    #expect(blocks.map(\.kind) == [.tableRow, .tableRow])
    #expect(blocks[1].cells.map { String($0.text.characters) } == ["", "13pt", "처음 값"])
  }

  @Test
  func `쓰고 있는 글의 닫지 않은 굵은 글자는 기호 없이 굵게 보여요`() {
    #expect(texts(blocks("먼저 **비었을 때", isWriting: true)) == ["먼저 비었을 때"])
    #expect(boldTexts(blocks("먼저 **비었을 때", isWriting: true)) == ["비었을 때"])
    #expect(texts(blocks("예시를 `Hello", isWriting: true)) == ["예시를 Hello"])
    #expect(texts(blocks("다 쓴 **글자")) == ["다 쓴 **글자"])
  }

  @Test
  func `따옴표로 끝나는 굵은 글자 뒤에 조사를 붙여도 굵게 보여요`() {
    #expect(boldTexts(blocks(#"인사말을 **"안녕하세요"**로 바꿔요"#)).count == 1)
  }
}
