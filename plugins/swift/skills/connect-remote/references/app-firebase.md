# 앱에 Firebase 잇기

1. `GoogleService-Info.plist`를 사용자에게 받아 `App/Sources`에 넣어요. 없으면 지어내지 않고 물어요.
2. `Tuist/ProjectDescriptionHelpers/AppTarget.swift`의 `packages`에 `firebase-ios-sdk`를, `packageProducts`에 `"FirebaseRemoteConfig"`와 `"FirebaseAnalytics"`를 더해요.
3. 아래 두 타입을 `App/Sources/Adapters`에 둬요. Core와 기능 모듈은 Firebase를 import하지 않아요.
4. `App.init`에서 `FirebaseApp.configure()`를 부르고 `AllOnFlags()`, `ConsoleEventLog()` 자리에 두 타입을 넣어요.

```swift
import Core
import FirebaseRemoteConfig
import Observation

/// Firebase Remote Config에서 플래그를 읽어요. 원격에 없는 플래그는 켜져 있어요.
@MainActor
@Observable
final class FirebaseFlags: RemoteFlags {
  @ObservationIgnored private let config: RemoteConfig = .remoteConfig()
  private var values: [String: Bool] = [:]

  init() {
    values = read()
  }

  func isOn(_ flag: Flag) -> Bool {
    values[flag.rawValue] ?? true
  }

  func refresh() async {
    _ = try? await config.fetchAndActivate()
    values = read()
  }

  private func read() -> [String: Bool] {
    Dictionary(uniqueKeysWithValues: config.allKeys(from: .remote).map { key in
      (key, config.configValue(forKey: key).boolValue)
    })
  }
}
```

```swift
import Core
import FirebaseAnalytics

/// 이벤트를 Firebase Analytics에 남겨요.
struct FirebaseEventLog: EventLog {
  func log(_ event: Event) {
    Analytics.logEvent(event.rawValue, parameters: nil)
  }
}
```
