import SwiftUI

/// 일을 시킬 때마다 AI에게 함께 알려 줄 글을 적어요. 잠그면 읽기만 해요.
struct AgentGuideRow: View {
  private static let title = "AI에게 항상 알려 줄 것"

  let place: AgentDesk.Place
  let desk: AgentDesk
  @Environment(\.isEnabled) private var isEnabled

  var body: some View {
    let written = desk.guide(at: place)
    VStack(alignment: .leading, spacing: 8) {
      VStack(alignment: .leading, spacing: 2) {
        Text(Self.title)
        Text(place.owner.writingGuide)
          .font(.callout)
          .foregroundStyle(.secondary)
          .fixedSize(horizontal: false, vertical: true)
      }
      if isEnabled {
        field
      } else {
        Text(written.isEmpty ? "아직 적은 것이 없어요." : written)
          .foregroundStyle(written.isEmpty ? .secondary : .primary)
          .fixedSize(horizontal: false, vertical: true)
      }
      if desk.drafts[place] != nil, isEnabled {
        let isSaving = desk.errands.isRunning(.guide(place))
        Button { Task { await desk.keepDraft(at: place) } } label: {
          BusyLabel(title: "저장하기", isBusy: isSaving)
        }
        .buttonStyle(.touch(.prominent))
        .disabled(isSaving)
      }
      RefusalLabel(reason: desk.errands.refusals[.guide(place)])
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }

  private var field: some View {
    ProseField(
      title: Self.title,
      prompt: place.job.prompt,
      text: Binding { desk.drafts[place] ?? desk.guide(at: place) } set: {
        desk.write($0, at: place)
      },
      lines: 2 ... 8,
      lineHeight: 19,
    )
    .font(.body)
    .fieldBox()
  }
}
