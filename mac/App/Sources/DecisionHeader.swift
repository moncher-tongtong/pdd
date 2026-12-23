import PDDApi
import SwiftUI

struct DecisionHeader: View {
  let decision: Decision

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(decision.label).font(.title).fontWeight(.bold)
      HStack(spacing: 12) {
        Text(decision.topic)
        Text(decision.state.label)
        ForEach(decision.needs, id: \.label) { need in
          Text("\(need.label) \(need.done, format: .number)/\(need.count, format: .number)")
        }
        Text(decision.createdAt, format: .dateTime.month().day().hour().minute())
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      if let doing = decision.doing {
        HStack(spacing: 8) {
          ProgressView().controlSize(.small)
          Text(doing)
        }
      }
    }
  }
}
