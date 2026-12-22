---
name: connect-remote
description: 앱에 Firebase Remote Config와 Firebase Analytics 같은 원격 설정, 분석 도구를 잇고 PDD 맵이 원격 플래그 값과 이벤트 지표를 보여 주게 할 때 써요. "Firebase 붙여 줘", "원격 플래그 연결해 줘", "이벤트 지표를 맵에서 보고 싶어" 같은 요청에 써요.
---

# 원격 설정과 분석 도구 잇기

잇는 곳은 두 군데예요.

| 곳 | 하는 일 | 잇는 것 |
|---|---|---|
| 앱 | 플래그를 읽고 이벤트를 남겨요 | `RemoteFlags`, `EventLog`를 따르는 App의 타입 |
| PDD 맵 서버 | 원격의 플래그 값과 이벤트 지표를 읽어 맵에 보여 줘요 | `FIREBASE_PROJECT_ID`, `GA4_PROPERTY_ID`와 Google 인증 |

## 앱에 Firebase 잇기

1. `GoogleService-Info.plist`를 사용자에게 받아 App 타깃 리소스에 넣어요. 없으면 지어내지 않고 물어요.
2. `Project.swift`의 `packages`에 `firebase-ios-sdk`를 더하고 앱 타깃 의존성에 `.package(product: "FirebaseRemoteConfig")`, `.package(product: "FirebaseAnalytics")`를 더해요.
3. 아래 두 타입을 `App/Sources`에 둬요. Core와 기능 모듈은 Firebase를 import하지 않아요.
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

## PDD 맵 서버에 Firebase 잇기

`mise run map:live`가 띄운 맵 서버가 아래 값을 보고 Firebase를 읽어요.

1. 사용자에게 Firebase 프로젝트 ID와 GA4 속성 ID(숫자)를 받아요. 지어내지 않아요.
2. 읽을 권한을 사용자가 준비해요. 둘 중 하나예요.
   - 서비스 계정: Firebase 프로젝트에서 서비스 계정에 `roles/firebaseremoteconfig.viewer`를 주고, GA4 속성의 액세스 관리에서 그 이메일을 뷰어로 더해요. 키 JSON은 저장소 밖에 둬요.
   - 본인 계정: `gcloud auth application-default login --scopes=https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/firebase.remoteconfig,https://www.googleapis.com/auth/analytics.readonly`를 돌리고 `gcloud auth application-default set-quota-project <프로젝트 ID>`로 할당량 프로젝트를 정해요.
   - 어느 쪽이든 그 프로젝트에 Firebase Remote Config API와 Google Analytics Data API가 켜져 있어야 해요.
3. 커밋하지 않는 `mise.local.toml`에 적어요. 본인 계정으로 로그인했으면 `GOOGLE_APPLICATION_CREDENTIALS`는 빼요.

```toml
[env]
FIREBASE_PROJECT_ID = "<프로젝트 ID>"
GA4_PROPERTY_ID = "<속성 ID>"
GOOGLE_APPLICATION_CREDENTIALS = "<키 JSON 경로>"
```

맵에서 기능을 고르면 그 기능이 쓰는 플래그의 원격 상태와 지난 7일의 이벤트 지표가 코드의 자리와 함께 보여요. 읽지 못하면 그 까닭이 같은 자리에 나와요. 코드에서 쓰지 않는 원격 플래그는 `GET /api/flags`의 `stale`에 나와요.

## Firebase가 아닌 원격 잇기

같은 꼴로 답하는 서버를 띄우고 그 주소를 `mise.local.toml`의 `PDD_FLAGS_URL`, `PDD_METRICS_URL`에 적어요. 이때 `FIREBASE_PROJECT_ID`, `GA4_PROPERTY_ID`는 적지 않아요. 적으면 맵 서버가 두 주소 대신 Firebase를 읽어요.

| 요청 | 답 |
|---|---|
| `GET <PDD_FLAGS_URL>` | `{ "flags": { "<키>": "on" \| "off" \| "partial" } }`. 원격에 있는 키를 모두 담아요 |
| `GET <PDD_METRICS_URL>?events=<키>,<키>` | `{ "events": { "<키>": { "<지표 이름>": <수> } } }` |
