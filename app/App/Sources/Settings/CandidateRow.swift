import PDDApi
import SwiftUI

/// 워크스페이스에 있어서 바로 더할 수 있는 사람이에요. 더하면 목록에서 빠져요.
struct CandidateRow: View {
  let candidate: Candidate
  let desk: TeamDesk
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let isAdding = desk.errands.isRunning(.member(candidate.id))
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 8))
    VStack(alignment: .leading, spacing: 8) {
      row {
        HStack(spacing: 8) {
          Avatar(name: candidate.name)
          VStack(alignment: .leading, spacing: 0) {
            Text(candidate.name).fontWeight(.medium)
            if let login = candidate.login {
              Text(login).font(.callout).foregroundStyle(.secondary)
            }
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        Button { Task { await desk.add(candidate) } } label: {
          BusyLabel(title: "추가하기", isBusy: isAdding)
        }
        .disabled(isAdding)
        .accessibilityLabel("\(candidate.name) 추가하기")
      }
      RefusalLabel(reason: desk.errands.refusals[.member(candidate.id)])
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 8)
  }
}
