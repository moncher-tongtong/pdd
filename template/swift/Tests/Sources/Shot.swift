import SwiftUI
import Testing
#if os(macOS)
import AppKit
#else
import UIKit
#endif

/// 화면 하나를 이미지로 남길 방법이에요. 시트는 뜨지 않으니 시트에 든 뷰를 바로 넣어요.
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
  @MainActor
  private static func image(of screen: some View, size: CGSize) async throws -> Data? {
    let window = NSWindow(
      contentRect: CGRect(origin: .zero, size: size),
      styleMask: [.titled],
      backing: .buffered,
      defer: false,
    )
    window.isReleasedWhenClosed = false
    window.contentView = NSHostingView(rootView: screen)
    window.orderBack(nil)
    defer { window.close() }
    try await Task.sleep(for: .milliseconds(300))
    guard
      let frame = window.contentView?.superview,
      let bitmap = frame.bitmapImageRepForCachingDisplay(in: frame.bounds)
    else { return nil }
    frame.cacheDisplay(in: frame.bounds, to: bitmap)
    return bitmap.representation(using: .png, properties: [:])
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
