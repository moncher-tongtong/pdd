import SwiftUI

/// 맵에 대해 알릴 것이 몇 개인지예요. 누르면 하나씩 적어 보여 줘요. 알릴 것이 없으면 아무것도 보이지 않아요.
struct MapNote: View {
  let title: String
  let detail: String
  let lines: [String]
  let symbol: String
  let color: Color
  /// 자리가 좁아서 이름 없이 개수만 보여 줘요.
  let isBrief: Bool
  @State private var isOpen = false

  private var name: String {
    "\(title) \(lines.count)개"
  }

  var body: some View {
    if !lines.isEmpty {
      Button { isOpen.toggle() } label: {
        HStack(spacing: 5) {
          Image(systemName: symbol).accessibilityHidden(true)
          Text(isBrief ? "\(lines.count)" : name)
        }
        .foregroundStyle(color)
      }
      .buttonStyle(.pill(isSelected: isOpen))
      .accessibilityLabel(name)
      .help(detail)
      .fixedSize()
      .popover(isPresented: $isOpen, arrowEdge: .bottom) {
        VStack(alignment: .leading, spacing: 10) {
          Text(detail).fontWeight(.medium)
          ProblemLines(problems: lines)
        }
        .padding(16)
        .frame(width: 420)
        .frame(maxHeight: 360)
        .presentationCompactAdaptation(.popover)
      }
    }
  }
}

extension MapNote {
  init(problems: [String], isBrief: Bool) {
    self.init(
      title: "코드와 다른 곳",
      detail: "기능 맵의 내용이 코드와 다른 곳이에요.",
      lines: problems,
      symbol: "exclamationmark.triangle",
      color: Theme.waiting,
      isBrief: isBrief,
    )
  }
}
