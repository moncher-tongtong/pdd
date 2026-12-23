import Testing
@testable import PDD

struct PatchTests {
  /// 줄 번호를 한눈에 견주려고 `앞 뒤 코드`로 적어요.
  private func rows(_ patch: Patch) -> [String] {
    zip(patch.lines, patch.text.split(separator: "\n", omittingEmptySubsequences: false)).map {
      "\($0.before.map(String.init) ?? "·") \($0.after.map(String.init) ?? "·") \($1)"
    }
  }

  @Test
  func `뭉치마다 적힌 자리부터 줄 번호를 다시 세요`() {
    let patch = Patch(unified: """
      @@ -1,3 +1,3 @@
       a
      -b
      +B
       c
      @@ -40,2 +40,3 @@ struct Greeting {
       d
      +e
       f
      """)
    #expect(rows(patch) == [
      "· · @@ -1,3 +1,3 @@",
      "1 1 a",
      "2 · b",
      "· 2 B",
      "3 3 c",
      "· · @@ -40,2 +40,3 @@ struct Greeting {",
      "40 40 d",
      "· 41 e",
      "41 42 f",
    ])
    #expect(patch.lines.map(\.mark) == [
      .aside,
      .same,
      .removed,
      .added,
      .same,
      .aside,
      .same,
      .added,
      .same,
    ])
  }

  @Test
  func `줄바꿈 없이 끝난다고 알리는 말은 파일의 줄로 세지 않아요`() {
    let patch = Patch(unified: "@@ -1 +1,2 @@\n-a\n\\ No newline at end of file\n+a\n+b")
    #expect(patch.lines.map(\.mark) == [.aside, .removed, .aside, .added, .added])
    #expect(patch.lines.map(\.after) == [nil, nil, nil, 1, 2])
  }

  @Test
  func `윈도우의 줄바꿈을 쓰는 파일도 줄마다 나눠요`() {
    let patch = Patch(unified: "@@ -1,2 +1,2 @@\r\n a\r\n-b\r\n+c")
    #expect(patch.text == "@@ -1,2 +1,2 @@\na\nb\nc\n")
    #expect(patch.lines.map(\.mark) == [.aside, .same, .removed, .added])
  }

  @Test
  func `한글과 그림 문자가 있어도 줄이 시작하는 자리를 맞춰요`() {
    let patch = Patch(unified: "+인사 👋🏽\n+다음")
    #expect(patch.lines.map(\.start) == [0, "인사 👋🏽\n".utf16.count])
  }

  @Test
  func `고친 줄의 표시는 떼어 내고, 새로 적은 파일은 적힌 그대로 둬요`() {
    let edited = Patch(edit: "- Text(\"안녕\")\n+ Text(\"안녕하세요\")")
    #expect(edited.text == "Text(\"안녕\")\nText(\"안녕하세요\")\n")
    #expect(edited.lines.map(\.mark) == [.removed, .added])

    let list = "# 할 일\n- 인사하기\n- 지우기"
    let written = Patch(edit: list)
    #expect(written.text == list + "\n")
    #expect(written.lines.map(\.mark) == [.same, .same, .same])
  }
}
