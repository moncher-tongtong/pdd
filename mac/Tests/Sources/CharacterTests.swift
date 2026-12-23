import Testing
@testable import PDD

struct CharacterTests {
  @Test(arguments: [("ㅎ", "g"), ("ㅊ", "c"), ("ㅓ", "j"), ("ㅏ", "k"), ("ㅔ", "p"), ("j", "j")])
  func `한글로 적어도 자판의 같은 자리에 있는 글자로 받아요`(_ typed: Character, _ letter: Character) {
    #expect(typed.latin == letter)
  }
}
