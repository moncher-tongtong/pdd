# 플래그와 이벤트

- 기능마다 `Core/Sources/Flag.swift`에 case를 두고, 뷰의 `if`나 모델의 메서드가 `Flag.이름`을 읽게 해요. PDD는 이 읽기를 보고 그 기능을 원격으로 끌 수 있는지 판단해요.
- 가설을 확인할 사용자 행동은 `Core/Sources/Event.swift`에 case로 두고 모델의 메서드에서 `events.log(Event.이름)`으로 남겨요. 모델은 `any EventLog`를 받아요. 이벤트 이름은 사용자에게 물어요.
- 원시 값은 원격 설정의 키이고 분석 도구의 이벤트 이름이에요. 이미 쓰는 값을 바꾸면 원격 값과 지난 지표가 끊겨요.
- `.hello`처럼 타입을 빼고 쓰면 PDD가 찾지 못해요.
- 원격 설정과 분석 도구는 `RemoteFlags`, `EventLog`를 따르는 App의 타입 뒤에 둬요.
