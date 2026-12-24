# Firebase가 아닌 원격 잇기

같은 꼴로 답하는 서버를 띄우고 그 주소를 프로젝트에 이은 앱 폴더의 `mise.local.toml`에 `PDD_FLAGS_URL`, `PDD_METRICS_URL`로 적어요. 주소는 그 폴더가 있는 Mac에서 열려야 해요. `FIREBASE_PROJECT_ID`, `GA4_PROPERTY_ID`는 적지 않아요. 적으면 두 주소 대신 Firebase를 읽어요.

| 요청 | 답 |
|---|---|
| `GET <PDD_FLAGS_URL>` | `{ "flags": { "<키>": "on" \| "off" \| "partial" } }`. 원격에 있는 키를 모두 담아요 |
| `GET <PDD_METRICS_URL>?events=<키>,<키>` | `{ "events": { "<키>": { "<지표 이름>": <수> } } }` |
