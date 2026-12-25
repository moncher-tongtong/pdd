import PDDApi

extension Components.Schemas.ServerPlanDto {
  /// 서버를 한 대에서 두 대로 늘리자는 구성이에요.
  static let twoServers: Self = .init(
    why: "공유 기능이 붙어 하루 사용자를 3,000명으로 어림했어요. 저녁에 몰리는 요청까지 받으려면 서버가 두 대 있어야 하고, 배포하는 동안에도 끊기지 않아요. 저장할 데이터가 5GB에 가까워지면 Basic으로 올려요.",
    monthly: "월 약 $13.86",
    monthlyBefore: "월 약 $8.87",
    rows: [
      .init(label: "예상 사용자", value: "하루 3,000명", before: "하루 1,000명"),
      .init(
        label: "서버",
        value: "공유 CPU 1개, 메모리 512MB, 2대",
        before: "공유 CPU 1개, 메모리 512MB, 1대",
      ),
      .init(label: "데이터베이스", value: "Postgres Developer"),
      .init(label: "저장할 데이터", value: "1GB"),
      .init(label: "내보낼 데이터", value: "한 달에 5GB", before: "한 달에 1GB"),
    ],
  )
}
