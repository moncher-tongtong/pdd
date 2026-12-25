final class LayerQA: Scenario {
  func test_가린_것을_꺼내서_눌러요() async throws {
    try await phone.open()
    try await phone.press("나머지")
    try await phone.press("겹치기")
    for number in 9...12 {
      try await phone.press("줄 \(number)")
      try await phone.shows("누른 것 줄 \(number)")
    }
    try await phone.press("칸 9")
    try await phone.shows("누른 것 칸 9")
    try await phone.scroll(to: "작은 시트")
    try await phone.press("작은 시트")
    for number in 6...8 {
      try await phone.press("시트 줄 \(number)")
      try await phone.shows("누른 것 시트 줄 \(number)")
    }
    try await phone.press("줄 8")
    try await phone.shows("누른 것 줄 8")
  }
}
