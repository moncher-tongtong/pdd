---
name: scenario
description: iPhone 앱을 시뮬레이터에 깔고 진짜 서버와 이어 사용자처럼 눌러 보는 시나리오를 쓰거나 고치거나 돌릴 때 써요. 테스트의 가짜로는 볼 수 없는 지도와 두 손가락, 카메라, 사진, 위치, 알림, 실시간, 연결 끊김, 결제, 링크를 여기서 확인해요.
---

# 시나리오 쓰기

`QA/Sources`에 써요. 시나리오마다 앱과 서버가 빈 채로 시작해요. `QA` 폴더가 없는 앱이면 시나리오를 쓰지 않아요.

규칙은 서버 테스트와 화면 테스트로 먼저 확인하고, 시나리오로는 그 둘이 볼 수 없는 것을 봐요.

- 앱이 부르는 요청마다 진짜 서버의 답이 화면에 보이는지
- `Adapters`에 넘긴 일이 정말 되는지, 허락을 거절해도 쓸 수 있는지
- 앱을 껐다 켜거나, 연결이 끊겼다 이어지거나, 다른 사람이 바꿔도 맞는지

```swift
import Api

final class ChatQA: Scenario {
  func test_남이_한_말이_바로_보여요() async throws {
    let other = HTTPChatApi(client: ApiClient(server: phone.server))
    try await phone.open()
    try await phone.press("대화")
    try await other.sendMessage(text: "거기 있어요?")
    try await phone.shows("거기 있어요?")
  }
}
```

`press`, `type`, `choose`, `move`, `shows`, `hides`, `disables`는 테스트의 `Screen`과 같아요. 길게 눌러 여는 메뉴만 `choose` 대신 `hold("줄")` 다음에 `press`로 골라요. 나머지는 이래요.

| 하는 일 | 부르는 것 |
|---|---|
| 앱 | `open()`, `quit()`, `leave()`, `comeBack()`, `open("shop://note/3")`, `reinstall()`(지웠다 다시 깔기) |
| 목록 | `scroll(to: "글자")`, `pullDown()`, `swipe("카드", .left)`, `hold("줄")` |
| 그림과 지도 | `pinch("지도", by: 2)`, `rotate("사진", by: 45)`, `drag("지도", from: CGPoint(x: 0.5, y: 0.8), to: CGPoint(x: 0.5, y: 0.2))`, `doublePress("사진")`, `slide("소리", to: 0.7)` |
| 글자로 알 수 없는 변화 | `changes("지도") { try await phone.pinch("지도", by: 2) }` |
| 허락을 묻는 창 | `allow()`, `refuse()` |
| 위치 | `stand(atLatitude: 37.57, longitude: 126.98)` |
| 알림 | `receive("새 글", data: ["note": "3"])`, `showsBanner("새 글")`, `pressBanner("새 글")` |
| 사진과 얼굴 | `pickPhoto()`, `showFace(isRight: true)` |
| 연결 | `disconnect()`, `reconnect()` |
| 오래 걸리는 일 | `shows("다 됐어요", within: .seconds(20))` |

- 지우는 시나리오는 둘을 남기고 하나만 지워요. 하나뿐인 것을 지우면 빈 화면으로 바뀌어서 지운 것이 남는 고장이 가려져요.
- 목록은 화면에 보이는 줄만 읽혀요. 아래쪽 줄이 없어졌는지는 그 바로 아래에 있던 줄로 `scroll(to:)`를 부른 다음 `hides`로 봐요.
- 위치처럼 화면에 그대로 나오지 않는 값은 서버에서 읽어 확인해요. `ApiClient(server: phone.serverAsUser)`로 부르면 앱과 같은 사람으로 답을 받아요. 앱이 서버에서 받은 것이 화면에 보인 다음에 써요.
- 글자가 없는 지도와 그림은 뷰에 `.accessibilityIdentifier("지도")`를 달아 찾아요.
- 시뮬레이터에는 카메라가 없어요. 어댑터가 허락은 그대로 묻고, `AVCaptureDevice.default(for: .video)`가 없으면 카메라에 보일 만한 이미지를 내놓게 해요. 시뮬레이터에서 Vision의 `DetectBarcodesRequest`는 던지니 이미지의 QR 코드는 `CIDetector`로 읽어요.
- 결제는 `QA/Sources`에 `.storekit` 파일을 두고 `StoreKitTest`의 `SKTestSession`에 `clearTransactions()`를 부르고 `disableDialogs = true`를 켠 다음 사요. 사려다 그만두는 것은 `setSimulatedError(.generic(.userCancelled), forAPI: .purchase)`로 일으키고, 다시 사기 전에 `nil`을 넣어 풀어요. `reinstall()`은 이 가게도 지워요. `SKTestSession`을 새로 만들고 `buyProduct(identifier:)`로 산 것을 되살린 다음 앱을 켜요. 앱은 켜질 때부터 `Transaction.updates`를 들어요. 가게 화면에서만 들어도 시나리오는 통과해요.
- Apple이나 다른 회사의 로그인 창은 시뮬레이터에서 끝까지 갈 수 없어요. 어댑터가 시뮬레이터에서는 창 대신 견본 토큰을 내놓게 하고, 그 토큰을 알아보는 코드는 `Server/test`에만 둬요. 배포하는 서버가 견본 토큰을 알아보면 누구나 남이 될 수 있어요.

`mise run qa --only ChatQA`로 일부만, `mise run qa`로 전부 돌려요. 떨어지면 시나리오의 줄, 그때 보이던 글자, 서버와 주고받은 것, 화면 이미지의 경로를 알려 줘요. 이미지부터 열어 보고 앱이 틀렸는지 시나리오가 틀렸는지 정해요.
