import SwiftUI

/// 바뀐 파일을 이어서 보여 줘요. 파일의 이름은 그 파일을 다 지나갈 때까지 위에 남아요.
struct ChangedFiles: View {
  let files: [ChangedFile]
  let build: RequestBuild
  let workspace: Workspace
  /// 처음과 다르게 접거나 펼친 파일이에요.
  @State private var toggled: Set<ChangedFile.ID> = []

  var body: some View {
    ScrollView {
      LazyVStack(spacing: 0, pinnedViews: .sectionHeaders) {
        VStack(alignment: .leading, spacing: 10) {
          TextRow(spacing: 8) {
            Text("바뀐 파일 \(files.count)개").font(.headline)
            LineCounts(
              added: files.reduce(0) { $0 + $1.added },
              removed: files.reduce(0) { $0 + $1.removed },
            )
          }
          BuildOutcome(build: build, workspace: workspace)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
        ForEach(files) { file in
          let isOpen = file.isLong == toggled.contains(file.id)
          Section {
            if isOpen, let patch = file.patch {
              PatchLines(patch: patch).padding(.vertical, 6)
            }
          } header: {
            FileHeader(file: file, isOpen: isOpen, toaster: workspace.toaster) {
              toggled.formSymmetricDifference([file.id])
            }
          }
        }
      }
      .padding(.bottom, 24)
    }
    .scrollEdgeEffectStyle(.hard, for: .top)
  }
}
