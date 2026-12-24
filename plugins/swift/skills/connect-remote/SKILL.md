---
name: connect-remote
description: 앱에 Firebase Remote Config와 Firebase Analytics 같은 원격 설정, 분석 도구를 잇고 PDD 맵이 원격 플래그 값과 이벤트 지표를 보여 주게 할 때 써요. "Firebase 붙여 줘", "원격 플래그 연결해 줘", "이벤트 지표를 맵에서 보고 싶어" 같은 요청에 써요.
allowed-tools: Read(/${CLAUDE_SKILL_DIR}/**)
---

# 원격 설정과 분석 도구 잇기

잇는 곳은 두 군데예요. 사용자가 말한 쪽만 이어요. 어느 쪽인지 말하지 않았으면 물어요.

| 곳 | 하는 일 | 여는 파일 |
|---|---|---|
| 앱 | `RemoteFlags`, `EventLog`를 따르는 App의 타입으로 플래그를 읽고 이벤트를 남겨요 | Firebase면 [references/app-firebase.md](references/app-firebase.md) |
| 맵 | 프로젝트에 이은 Mac의 맥앱 Nod가 원격의 플래그 값과 이벤트 지표를 읽어 맵에 보여 줘요 | Firebase면 [references/map-firebase.md](references/map-firebase.md), 아니면 [references/map-custom.md](references/map-custom.md) |

- 맵에 이을 값은 프로젝트에 이은 앱 폴더의 `mise.local.toml`에 적어요. 같은 앱이라도 다른 클론이나 워크트리에 적은 것은 Nod가 읽지 않아요. 이은 폴더는 그 Mac에서 Nod를 열고 **설정**의 **이 Mac**을 보면 나와요. 지금 폴더가 이은 폴더인지 사용자에게 먼저 묻고, 아니면 거기서 할 일을 알려 줘요.
- 앱에 Firebase가 아닌 도구를 이을 때도 Firebase 파일의 두 타입과 같은 모양으로 감싸요.
- 프로젝트 ID, 키, 설정 파일은 사용자에게 받아요. 지어내지 않아요.
