/// `xcresulttool get test-results summary`가 내놓는 JSON에서 쓰는 값이에요.
struct XcodeTestSummary: Decodable {
  let startTime: Double
}
