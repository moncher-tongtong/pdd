import ProjectDescription

/// 앱의 Info.plist에 적는 값이에요. 카메라나 위치처럼 사용자의 허락이 필요한 것을 쓰면 `NSCameraUsageDescription`처럼
/// 까닭을 적어요. 까닭이 없으면 그 기능을 쓰는 순간 앱이 꺼져요.
let infoPlist: [String: Plist.Value] = [
  "UILaunchScreen": [:],
  // `Settings.swift`의 `SERVER_URL`이에요.
  "ServerURL": "$(SERVER_URL)",
  "NSAppTransportSecurity": ["NSAllowsLocalNetworking": true],
  "NSCameraUsageDescription": "QR 코드를 읽어요.",
  "NSFaceIDUsageDescription": "자물쇠를 열어요.",
  "NSLocationWhenInUseUsageDescription": "가까운 곳을 보여 줘요.",
  "CFBundleURLTypes": [["CFBundleURLSchemes": ["shop"]]],
]

/// iCloud나 Apple로 로그인처럼 Apple이 앱에 주는 권한이에요. `"com.apple.developer.applesignin": ["Default"]`처럼 적어요.
/// 맥은 개발자 팀으로 서명하지 않은 앱에 이런 권한이 있으면 띄우지 않아요. `Settings.swift`에 팀이 없으면 적지 않고 물어요.
let entitlements: [String: Plist.Value] = [:]

/// 밖에서 받는 Swift 패키지예요.
public let packages: [Package] = []

/// `packages`에서 앱이 쓰는 모듈의 이름이에요.
let packageProducts: [String] = []

/// 위젯처럼 앱과 함께 깔리는 타깃이에요. `product`는 `.appExtension`으로 적어요. `Widget`은 `App/<이름>`에, 뷰와 모델은
/// 테스트할 수 있게 기능에 두고 그 기능을 `dependencies`에 적어요.
let extensions: [Target] = []
