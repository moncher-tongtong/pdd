import XCTest

/// 진짜 앱과 진짜 서버로 보는 시나리오의 바탕(base class)이에요. 시나리오마다 앱과 서버가 처음 깐 때의 모습으로 시작해요. 앱은
/// `phone.open()`을 불러야 켜져요. Xcode의 UI 테스트는 XCTest로만 쓸 수 있어요.
@MainActor
class Scenario: XCTestCase {
  private(set) var phone: Phone!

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
    let problem = issue.associatedError as? Phone.Problem
    let place = problem.map { problem in
      XCTSourceCodeContext(location: XCTSourceCodeLocation(
        fileURL: URL(filePath: #filePath).deletingLastPathComponent()
          .appending(path: "\(Self.self).swift"),
        lineNumber: problem.line,
      ))
    }
    super.record(XCTIssue(
      type: issue.type,
      compactDescription: problem?.description ?? issue.compactDescription,
      detailedDescription: issue.detailedDescription,
      sourceCodeContext: place ?? issue.sourceCodeContext,
      associatedError: issue.associatedError,
      attachments: issue.attachments,
    ))
  }
}
