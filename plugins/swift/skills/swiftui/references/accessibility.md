# 접근성

- 아이콘만 있는 버튼도 글자를 함께 줘요. `Button("닫기", systemImage: "xmark") { … }`에 `.labelStyle(.iconOnly)`를 붙이면 VoiceOver가 "닫기"로 읽어요. 그림의 모양이 아니라 하는 일을 적어요.
- 밀기나 길게 누르기로만 되는 일은 `.accessibilityAction(named:)`으로도 할 수 있게 해요.
- 여러 조각으로 된 셀은 `.accessibilityElement(children: .combine)`으로 하나로 묶고, 셀 안의 버튼은 `.accessibilityAction(named:)`으로 옮겨요. 묶지 않으면 셀마다 조각을 하나씩 지나야 해요.
- 꾸미는 그림은 `Image(decorative:)`로 둬요.
- 색으로만 상태를 가르지 않아요. 글자나 그림을 함께 바꿔요.
- 누르는 자리는 가로세로 44포인트보다 작지 않게 해요. 그림이 작으면 `.frame`과 `.contentShape`로 넓혀요.
- 큰 글자에서 가로로 다 들어가지 않는 줄은 `ViewThatFits`로 세로 배치를 함께 줘요.
- 시스템 컨트롤이 이미 읽어 주는 것에는 `accessibilityLabel`을 다시 달지 않아요.
