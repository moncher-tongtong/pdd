import SwiftUI

/// 아이디어 컨펌부터 배포까지 누가 무엇을 결정했는지 차례로 보여 줘요.
struct RequestRecords: View {
  let records: [RequestRecord]

  var body: some View {
    if !records.isEmpty {
      VStack(alignment: .leading, spacing: 14) {
        Divider().overlay(Theme.hairline)
        PrdSection(.records, items: records) { RequestRecordRow(record: $0) }
        Text("대화에서 정한 내용은 PRD를 확정할 때 함께 승인돼요.")
          .font(.callout)
          .foregroundStyle(.secondary)
      }
    }
  }
}
