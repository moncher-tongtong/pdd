import PDDApi
import SwiftUI

/// 한 일 하나예요. 왼쪽의 세로선으로 앞뒤의 일과 이어져요.
struct StepRow: View {
  let step: BuildStep
  let isOpen: Bool
  let toggle: () -> Void

  var body: some View {
    StepThread(top: top, isFirst: step.id == 0) {
      Image(systemName: step.kind.symbol)
        .font(.system(size: step.kind == .stage ? 7 : 11))
        .foregroundStyle(step.kind == .failed ? Theme.returned : .secondary)
        .accessibilityLabel(step.kind.label)
        .help(step.kind.label)
    } content: {
      switch step.kind {
      case .stage:
        HStack(alignment: .firstTextBaseline) {
          Text(step.text.inlineMarkdown).fontWeight(.semibold)
          Spacer(minLength: 12)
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
            PatchView(patch: patch).padding(.vertical, 6).codeBox()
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
