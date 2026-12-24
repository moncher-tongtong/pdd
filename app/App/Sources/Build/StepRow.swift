import PDDApi
import SwiftUI

/// 한 일 하나예요. 왼쪽의 세로선으로 앞뒤의 일과 이어져요.
struct StepRow: View {
  let step: BuildStep
  let isOpen: Bool
  let toggle: () -> Void
  @Fitted private var stageSize = 7
  @Fitted private var symbolSize = 11
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let isHuge = typeSize.isAccessibilitySize
    let stage = isHuge
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline))
    StepThread(top: top, isFirst: step.id == 0) {
      Image(systemName: step.kind.symbol)
        .font(.system(size: step.kind == .stage ? stageSize : symbolSize))
        .foregroundStyle(step.kind == .failed ? Theme.returned : .secondary)
        .accessibilityLabel(step.kind.label)
        .help(step.kind.label)
    } content: {
      switch step.kind {
      case .stage:
        stage {
          Text(step.text.inlineMarkdown).fontWeight(.semibold)
          if !isHuge {
            Spacer(minLength: 12)
          }
          Text(step.at, format: .dateTime.hour().minute().second())
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .help(step.at.formatted(date: .long, time: .standard))
        }
        .accessibilityAddTraits(.isHeader)

      case .say:
        Text(step.text.inlineMarkdown).lineSpacing(3).textSelection(.enabled)

      case .failed:
        ReasonText(text: step.text)

      case .skill,
           .read:
        ToolText(text: step.text)

      case .edit:
        if let patch = step.patch {
          FoldedStep(text: step.text, isOpen: isOpen, toggle: toggle) {
            PatchLines(patch: patch).padding(.vertical, 6).codeBox()
          }
        } else {
          ToolText(text: step.text)
        }

      case .run:
        ViewThatFits(in: .horizontal) {
          ToolText(text: step.text)
          FoldedStep(text: step.text, isOpen: isOpen, toggle: toggle) { CodeText(text: step.text) }
        }
      }
    }
  }

  private var top: Double {
    switch step.kind {
    case .stage: step.id == 0 ? 0 : 20
    case .say,
         .failed: 6
    case .skill,
         .read,
         .edit,
         .run: 3
    }
  }
}
