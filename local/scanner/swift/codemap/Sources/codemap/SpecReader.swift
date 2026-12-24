/// vitest로 쓴 서버의 테스트 파일에서 테스트를 `스위트/이름`으로 찾아요.
enum SpecReader {
  /// 들여쓰지 않은 `describe`가 스위트예요. 그 안에 든 `describe`는 이름에 넣지 않아요.
  static func tests(in source: String) -> [String] {
    // 주석, 정규식, 보통 문자열, `/…/.test(` 같은 메서드도 찾아서 지나가야 그 속의 것을 테스트로 세지 않아요.
    let tokens = #/
      //[^\n]* | /\*.*?\*/ | \.\w+
      | (?:[(,=:?!&|>\[]|\breturn)\s*/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+/
      | (?: (?<call>^describe|\b(?:it|test)) (?:\.\w+)* \s*\(\s* | (?<second>(?:\)|`(?:\\.|[^`\\])*`)\s*\(\s*) )?
        (?<text> '(?:\\.|[^'\\\n])*' | "(?:\\.|[^"\\\n])*" | `(?:\\.|[^`\\])*` )
      | (?<table>^describe|\b(?:it|test)) \b
    /#
    .dotMatchesNewlines()
    .anchorsMatchLineEndings()
    .matchingSemantics(.unicodeScalar)
    .wordBoundaryKind(.simple)
    var tests = [String]()
    var suite: String?
    // `it.each([…])('이름')`과 it.each`…`('이름')은 이름이 뒤의 괄호에 있어요. 그 괄호를 만날 때까지 기억해요.
    var waiting: Substring?
    for token in source.matches(of: tokens) {
      waiting = token.call ?? token.table ?? waiting
      guard
        let call = waiting,
        let text = token.text,
        token.call != nil || token.second != nil
      else { continue }
      waiting = nil
      let name = text.dropFirst().dropLast().replacing(/\\(.)/) { $0.output.1 }
      if call == "describe" {
        suite = String(name)
      } else if let suite {
        tests.append("\(suite)/\(name)")
      }
    }
    return tests
  }
}
