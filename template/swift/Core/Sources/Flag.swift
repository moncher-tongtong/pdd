/// 출시 없이 원격으로 끌 수 있는 기능이에요. 원시 값이 Firebase Remote Config 같은 원격 설정의 키예요.
///
/// 코드에서는 `Flag.hello`처럼 타입을 적어 읽어요. PDD가 그 자리를 찾아 맵에 붙이고 원격 값과 맞춰 봐요.
public enum Flag: String, CaseIterable, Sendable {
  case hello
}
