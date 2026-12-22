import os

enum Log {
  static let events: Logger = .init(subsystem: "__BUNDLE__", category: "events")
}
