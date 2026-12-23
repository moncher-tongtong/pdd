import AppKit
import PDDApi
import SwiftUI

/// 바뀐 파일의 이름과 바뀐 줄의 수예요. 누르면 내용을 접거나 펼쳐요.
struct FileHeader: View {
  let file: ChangedFile
  let isOpen: Bool
  let toaster: Toaster
  let toggle: () -> Void

  var body: some View {
    HStack(spacing: 8) {
      Button(action: toggle) {
        HStack(spacing: 8) {
          FoldMark(isOpen: isOpen).opacity(file.patch == nil ? 0 : 1).frame(width: 10)
          name.lineLimit(1).truncationMode(.middle).help(fullName)
          if let label = file.kind.label {
            Text(label).font(.subheadline).foregroundStyle(.secondary).fixedSize()
          }
          Spacer(minLength: 12)
          LineCounts(added: file.added, removed: file.removed).fixedSize()
        }
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .disabled(file.patch == nil)
      .accessibilityValue(isOpen ? "펼침" : "접힘")
      Button("경로 복사", systemImage: "square.on.square") {
        NSPasteboard.general.copy(file.path)
        toaster.show("파일 경로를 복사했어요", detail: file.path)
      }
      .labelStyle(.iconOnly)
      .buttonStyle(.borderless)
      .foregroundStyle(.tertiary)
      .help("경로 복사")
    }
    .padding(.horizontal, 20)
    .frame(height: 36)
    .background(Theme.raised)
    .overlay(alignment: .bottom) { Theme.hairline.frame(height: 1) }
    .accessibilityAddTraits(.isHeader)
  }

  private var name: Text {
    let slash = file.path.lastIndex(of: "/").map(file.path.index(after:)) ?? file.path.startIndex
    let folder = Text(file.path[..<slash]).foregroundStyle(.secondary)
    let last = Text(file.path[slash...]).fontWeight(.medium)
    let was = Text(file.was.map { "\($0) → " } ?? "").foregroundStyle(.tertiary)
    return Text("\(was)\(folder)\(last)")
  }

  private var fullName: String {
    [file.was, file.path].compactMap(\.self).joined(separator: " → ")
  }
}

extension ChangedFile.Kind {
  fileprivate var label: String? {
    switch self {
    case .added: "새 파일"
    case .modified: nil
    case .renamed: "옮김"
    case .deleted: "지움"
    }
  }
}
