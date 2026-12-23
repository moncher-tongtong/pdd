---
name: swiftui
description: SwiftUI 뷰의 body를 쓰거나 고칠 때, 스크롤이 끊길 때, VoiceOver와 큰 글자를 챙길 때 써요.
allowed-tools: Read(/${CLAUDE_SKILL_DIR}/**)
---

# SwiftUI 뷰 쓰기

- `body`는 여러 번 불려요. 정렬, 걸러 내기, 파싱, 포맷터 만들기는 모델에서 끝내고 뷰는 결과만 읽어요.
- 누르는 것은 `onTapGesture`가 아니라 `Button`으로 만들어요. 눌린 표시와 VoiceOver의 버튼 표시가 따라와요. 모양은 `ButtonStyle`로 바꿔요.
- 같은 뷰의 모양만 달라질 때는 `if`로 두 벌을 쓰지 않고 수정자에 넘기는 값을 바꿔요. `if`로 나누면 서로 다른 뷰가 되어 상태와 애니메이션이 끊겨요.
- `AnyView`로 감싸지 않아요. `@ViewBuilder`나 제네릭을 써요.
- 글자는 `.body`, `.headline` 같은 시스템 글자 모양을 쓰고 글자를 담는 곳의 높이를 고정하지 않아요. 내용이 늘 수 있는 화면은 스크롤되게 해요.
- 날짜와 수는 `Text(date, format: …)`처럼 `FormatStyle`로 보여 줘요.

| 이럴 때 | 여는 파일 |
|---|---|
| `List`, `LazyVStack`, `LazyVGrid`, `ForEach`를 쓰거나 스크롤이 끊길 때 | [references/lists.md](references/lists.md) |
| 아이콘만 있는 버튼, 직접 만든 제스처, 여러 조각으로 된 셀, 그림이나 색으로 뜻을 전하는 화면을 만들 때 | [references/accessibility.md](references/accessibility.md) |
