import SwiftUI
import Testing
#if os(macOS)
import AppKit
import ScreenCaptureKit
#else
import UIKit
#endif

/// 화면 하나를 이미지로 남길 방법이에요. 맥에서는 뷰가 띄운 시트, 알림, 팝오버도 함께 찍혀요. iPhone에서는 시트에 든 뷰를 바로
/// 넣어요.
struct Shot: Sendable, CustomTestStringConvertible {
  let id: String
  private let image: @MainActor @Sendable () async throws -> Data?

  var testDescription: String { id }

  init(
    _ id: String,
    size: CGSize = .init(width: 800, height: 600),
    of screen: @escaping @MainActor @Sendable () async throws -> some View,
  ) {
    self.id = id
    image = { try await Self.image(of: screen(), size: size) }
  }

  @MainActor
  func save() async throws {
    let folder = Repository.root.appending(path: ".build/shots")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try #require(await image()).write(to: folder.appending(path: "\(id).png"))
  }

  #if os(macOS)
  /// 유리와 시트는 창 서버가 그려서 `cacheDisplay`로는 빈칸만 남아요. 그래서 창 서버가 그린 자기 창을 받아요. 자기 창이라 화면 기록
  /// 권한이 없어도, 화면이 잠겨 있어도 돼요.
  @MainActor
  private static func image(of screen: some View, size: CGSize) async throws -> Data? {
    NSWindow.crashOnExceptions()
    let window = NSWindow(
      contentRect: CGRect(origin: .zero, size: size),
      styleMask: [.titled, .closable, .miniaturizable, .fullSizeContentView],
      backing: .buffered,
      defer: false,
    )
    window.isReleasedWhenClosed = false
    window.animationBehavior = .none
    window.contentView = NSHostingView(rootView: screen)
    window.orderBack(nil)
    // 창을 닫기만 하면 뷰가 남아서 그 `.task`가 다음 테스트까지 돌아요.
    defer {
      for layer in window.sheets + (window.childWindows ?? []) + [window] {
        layer.contentView = nil
      }
      window.close()
    }
    try await Task.sleep(for: .milliseconds(300))
    if !window.sheets.isEmpty || window.childWindows?.isEmpty == false {
      // 시트와 팝오버는 떠오르는 데 0.6초쯤 걸려요.
      try await Task.sleep(for: .milliseconds(700))
    }
    let windows = try await SCShareableContent.currentProcess.windows
    guard let shown = windows.first(where: { Int($0.windowID) == window.windowNumber })
    else { return nil }
    return try await NSBitmapImageRep(cgImage: capture(shown, triesLeft: 5))
      .representation(using: .png, properties: [:])
  }

  /// 같은 앱의 테스트가 여러 곳에서 함께 돌면 가끔 오류 -3811로 실패하고 잠시 뒤에는 다시 돼요.
  @MainActor
  private static func capture(_ window: SCWindow, triesLeft: Int) async throws -> CGImage {
    let configuration = SCScreenshotConfiguration()
    configuration.showsCursor = false
    do {
      let output = try await SCScreenshotManager.captureScreenshot(
        contentFilter: SCContentFilter(desktopIndependentWindow: window),
        configuration: configuration,
      )
      return try #require(output.sdrImage)
    } catch where triesLeft > 0 {
      try await Task.sleep(for: .milliseconds(200))
      return try await capture(window, triesLeft: triesLeft - 1)
    }
  }
  #else
  @MainActor
  private static func image(of screen: some View, size: CGSize) async throws -> Data? {
    guard
      let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first
    else { return nil }
    let window = UIWindow(windowScene: scene)
    window.rootViewController = UIHostingController(rootView: screen)
    window.makeKeyAndVisible()
    try await Task.sleep(for: .milliseconds(300))
    return UIGraphicsImageRenderer(bounds: window.bounds).pngData { _ in
      window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
    }
  }
  #endif
}
