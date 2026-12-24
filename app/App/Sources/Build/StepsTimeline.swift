import PDDApi
import SwiftUI

/// 한 일을 차례로 잇고, 맨 아래에 지금 하는 일이나 끝난 모습을 보여 줘요.
struct StepsTimeline: View {
  let request: Request
  let steps: [BuildStep]
  let build: RequestBuild
  let workspace: Workspace
  @State private var opened: Set<BuildStep.ID> = []
  @State private var position: ScrollPosition = .init(edge: .bottom)
  @State private var isAtBottom = true
  @Narrow private var isNarrow

  var body: some View {
    ScrollView {
      LazyVStack(spacing: 0) {
        ForEach(steps) { step in
          StepRow(
            step: step,
            isOpen: opened.contains(step.id),
          ) {
            // 펼친 것을 읽는 동안에는 맨 아래로 끌려가지 않아요.
            position = ScrollPosition()
            opened.formSymmetricDifference([step.id])
          }
        }
        if let doing = build.doing?.value1 {
          StepThread(top: 6, isFirst: steps.isEmpty, isLast: true) {
            ProgressView().controlSize(.mini)
          } content: {
            HStack(spacing: 6) {
              // 만들고 있을 때 방금 한 일은 바로 위에 있어서, 지금이 어느 단계인지를 알려요.
              Text(build.state.value1 == .queued ? doing.text : request.phase.value1.label)
              if let since = build.startedAt {
                ElapsedTime(since: since)
              }
            }
            .foregroundStyle(.secondary)
          }
        } else {
          StepThread(top: 20, isLast: true) {
            StatusGlyph(request.phase.value1)
          } content: {
            VStack(alignment: .leading, spacing: 10) {
              Text(request.phase.value1.label).fontWeight(.semibold)
              BuildOutcome(build: build, workspace: workspace, above: steps.last?.text)
            }
          }
        }
      }
      .frame(maxWidth: 760)
      .padding(.horizontal, isNarrow ? 16 : 28)
      .padding(.vertical, 20)
      .frame(maxWidth: .infinity)
    }
    .scrollPosition($position)
    .scrollEdgeEffectStyle(.hard, for: .top)
    .onScrollGeometryChange(for: Double.self) { geometry in
      geometry.contentSize.height - geometry.visibleRect.maxY
    } action: { _, below in
      isAtBottom = below < 24
      // 아래의 줄을 그리면서 높이를 다시 재면 맨 아래에 못 미치거나 지나쳐요.
      if abs(below) >= 24, position.edge == .bottom {
        position.scrollTo(edge: .bottom)
      }
    }
    .onChange(of: steps.last?.id) {
      if isAtBottom {
        position.scrollTo(edge: .bottom)
      }
    }
    .overlay(alignment: .bottom) {
      if !isAtBottom {
        Button {
          withAnimation(.snappy(duration: 0.2)) { position.scrollTo(edge: .bottom) }
        } label: {
          Label("맨 아래로", systemImage: "arrow.down")
            .font(.callout)
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(Theme.raised, in: .capsule)
            .overlay { Capsule().strokeBorder(Theme.edge) }
            .contentShape(.capsule)
        }
        .buttonStyle(.touch(.plain))
        .shadow(color: .black.opacity(0.15), radius: 8, y: 2)
        .keyboardShortcut(.downArrow)
        .help("맨 아래로", keys: "⌘↓")
        .padding(.bottom, 16)
      }
    }
  }
}
