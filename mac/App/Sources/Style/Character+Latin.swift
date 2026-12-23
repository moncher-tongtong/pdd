extension Character {
  private static let latin: [Character: Character] = .init(
    uniqueKeysWithValues: zip("ㅁㅠㅊㅇㄷㄹㅎㅗㅑㅓㅏㅣㅡㅜㅐㅔㅂㄱㄴㅅㅕㅍㅈㅌㅛㅋ", "abcdefghijklmnopqrstuvwxyz")
  )

  /// 두벌식으로 적은 글자를 자판의 같은 자리에 있는 영문으로 바꿔요. 한글 입력 상태에서도 단축키가 들어요.
  var latin: Character {
    Self.latin[self] ?? self
  }
}
