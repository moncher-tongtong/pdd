import Testing

struct ShotTests {
  @Test(arguments: shots)
  func `화면을 이미지로 남겨요`(shot: Shot) async throws {
    try await shot.save()
  }
}
