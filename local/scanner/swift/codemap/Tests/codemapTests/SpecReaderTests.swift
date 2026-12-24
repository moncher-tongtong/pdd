import Testing
@testable import codemap

struct SpecReaderTests {
  /// 스위트 안에 `body`를 두고 읽은 이름이에요.
  private func names(_ body: String) -> [String] {
    SpecReader.tests(in: "describe('HelloServerTests', () => {\n\(body)\n});\n")
  }

  @Test(arguments: [
    #"  it('인사를 돌려줘요', () => {});"#: "인사를 돌려줘요",
    #"  it("it's 한 번만 세요", () => {});"#: "it's 한 번만 세요",
    #"  it(`"큰"따옴표를 받아요`, () => {});"#: #""큰"따옴표를 받아요"#,
    #"  it('\'작은\' 따옴표를 받아요', () => {});"#: "'작은' 따옴표를 받아요",
    #"  it('주소는 http://pdd.test/* 예요', () => {});"#: "주소는 http://pdd.test/* 예요",
    #"  it.skip('나중에 해요', () => {});"#: "나중에 해요",
    #"  test('test로도 적어요', () => {});"#: "test로도 적어요",
    "  it(\n    '이름이 길어 줄을 바꿔요',\n    () => {},\n  );": "이름이 길어 줄을 바꿔요",
    "  it.each([\n    ['a', f(1)],\n  ])('%s를 받아요', () => {});": "%s를 받아요",
    "  it.each`\n    text | length\n    ${'가'} | ${1}\n  `('$text의 길이를 세요', () => {});": "$text의 길이를 세요",
    "  it.skipIf(process.env['CI'])('CI에서는 건너뛰어요', () => {});": "CI에서는 건너뛰어요",
  ])
  func `적는 법이 달라도 이름을 읽어요`(source: String, name: String) {
    #expect(names(source) == ["HelloServerTests/\(name)"])
  }

  @Test(arguments: [
    "  // it('한 줄 주석', () => {});",
    "  /*\n  it('여러 줄 주석', () => {});\n  */",
    "  const code = `\n  it('문자열', () => {});\n`;",
    "  expect(/^1/.test('1')).toBe(true);",
    "  await wait('1');",
    "  expect(quote).toMatch(/^[/`]$/);",
    "  const isQuoted = (text: string) => {\n    return /['`]/.test(text);\n  };",
  ])
  func `테스트가 아닌 것은 세지 않아요`(source: String) {
    let body = "\(source)\n  it('셀 것', () => {});\n  const end = `끝`;"
    #expect(names(body) == ["HelloServerTests/셀 것"])
  }

  @Test
  func `들여쓴 describe는 스위트가 아니에요`() {
    let source = """
      describe('HelloServerTests', () => {
        describe('처음이면', () => {
          it('1을 돌려줘요', () => {});
        });
        it('인사를 돌려줘요', () => {});
      });
      describe('MoodServerTests', () => {
        it('기분을 적어요', () => {});
      });
      """
    #expect(SpecReader.tests(in: source) == [
      "HelloServerTests/1을 돌려줘요",
      "HelloServerTests/인사를 돌려줘요",
      "MoodServerTests/기분을 적어요",
    ])
  }
}
