import Synchronization
import XCTest

/// 진짜 앱과 진짜 서버로 보는 시나리오의 바탕(base class)이에요. 시나리오마다 앱과 서버가 처음 깐 때의 모습으로 시작해요. 앱은
/// `phone.open()`을 불러야 켜져요. Xcode의 UI 테스트는 XCTest로만 쓸 수 있어요.
@MainActor
class Scenario: XCTestCase {
  private(set) var phone: Phone!
  /// 마지막으로 `phone`에 시킨 줄이에요. 아직 시킨 것이 없으면 0이에요.
  nonisolated let line: Mutex<Int> = .init(0)

  override func setUp() async throws {
    phone = try await Phone(for: self)
  }

  override func tearDown() async throws {
    if testRun?.totalFailureCount == 0 {
      try await phone.finish()
    }
  }

  /// Xcode의 함수가 남기는 실패는 테스트를 그 자리에서 끊으려다 비동기 테스트를 영영 멈춰 세워요. 끊으라는 표시 없이 옮겨 적고 대신
  /// `phone`에 시키는 다음 일에서 그만둬요.
  override func record(_ issue: XCTIssue) {
    guard !(issue.associatedError is Phone.Stopped) else { return }
    super.record(placed(issue))
  }

  /// 시나리오의 줄과 까닭을 적은 실패예요.
  nonisolated func placed(_ issue: XCTIssue) -> XCTIssue {
    let problem = problem(of: issue)
    let place = problem.map { problem in
      XCTSourceCodeContext(location: XCTSourceCodeLocation(
        fileURL: URL(filePath: #filePath).deletingLastPathComponent()
          .appending(path: "\(Self.self).swift"),
        lineNumber: problem.line,
      ))
    }
    return XCTIssue(
      type: issue.type,
      compactDescription: problem?.description ?? issue.compactDescription,
      detailedDescription: issue.detailedDescription,
      sourceCodeContext: place ?? issue.sourceCodeContext,
      associatedError: issue.associatedError,
      attachments: issue.attachments,
    )
  }

  nonisolated private func problem(of issue: XCTIssue) -> Phone.Problem? {
    if let problem = issue.associatedError as? Phone.Problem {
      return problem
    }
    // `throws(ApiError)`로 던진 것은 XCTest가 보지 못해서 던진 자리가 없어요.
    let isPlaced = issue.sourceCodeContext.callStack.contains {
      // swiftlint:disable:next scenario_hidden_failure - 자리를 모르는 것도 답이에요.
      (try? $0.symbolInfo())?.location != nil
    }
    guard
      issue.type == .thrownError,
      !isPlaced,
      let error = issue.associatedError
    else { return nil }
    let last = line.withLock(\.self)
    let place = last == 0 ? "첫 `phone` 줄보다 앞" : "이 줄부터 다음 `phone` 줄 사이"
    return Phone.Problem(line: last, ["\(error) [던진 곳] \(place)"])
  }
}
