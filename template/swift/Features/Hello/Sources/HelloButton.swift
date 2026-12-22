public import SwiftUI
import HelloInterface

/// 누르면 인사말을 보여 주는 버튼이에요.
public struct HelloButton: View {
  private let model: HelloButtonModel

  public init(model: HelloButtonModel) {
    self.model = model
  }

  public var body: some View {
    VStack(spacing: 16) {
      Button("Say hello") { model.sayHello() }
      if let greeting = model.greeting {
        Text(greeting.text)
      }
    }
  }
}
