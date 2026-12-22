/// 사용자가 한 일을 남기는 이벤트예요. 원시 값이 Firebase Analytics 같은 분석 도구에 남는 이벤트 이름이에요.
///
/// 코드에서는 `Event.helloSaid`처럼 타입을 적어 남겨요. PDD가 그 자리를 찾아 맵에 붙이고 지표는 분석 도구에서 읽어요.
public enum Event: String, Sendable {
  case helloSaid = "hello_said"
}
