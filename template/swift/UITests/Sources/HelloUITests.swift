import XCTest

final class HelloUITests: XCTestCase {
  @MainActor
  func test_인사를_청하면_인사말이_보여요() {
    let app = XCUIApplication()
    app.launch()
    app.buttons.firstMatch.tap()
    XCTAssertTrue(app.staticTexts.firstMatch.waitForExistence(timeout: 5))

    let screenshot = XCTAttachment(screenshot: app.screenshot())
    screenshot.name = "rule-1"
    screenshot.lifetime = .keepAlways
    add(screenshot)
  }
}
