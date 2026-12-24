public import SwiftUI
import Api

/// 누르면 인사말을 보여 주는 버튼이에요.
public struct HelloButton: View {
  private let model: HelloButtonModel

  public init(model: HelloButtonModel) {
    self.model = model
  }

  public var body: some View {
    VStack(spacing: 16) {
      Button("인사하기") { Task { await model.sayHello() } }
        .disabled(model.saying.isRunning)
      if let greeting = model.greeting {
        Text("\(greeting.text) \(greeting.count)번째 인사예요.")
      }
      if let problem = model.saying.problem {
        Text(problem).foregroundStyle(.red)
      }
    }
    .onDisappear { model.saying.problem = nil }
  }
}
