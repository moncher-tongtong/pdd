/// 사용자에게 보여 주는 인사말이에요.
public struct Greeting: Equatable, Sendable {
  public let text: String

  public init(text: String) {
    self.text = text
  }
}
