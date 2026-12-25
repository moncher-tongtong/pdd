#if os(macOS)
import PDDServerApi
import SwiftUI

/// 이 Mac에 이은 폴더예요. 연결을 끊으면 그 프로젝트의 일을 이 Mac이 더 하지 않아요.
struct MacSettings: View {
  @State private var errands: RowErrands<LinkedFolder.ID> = .init()
  @Environment(Runner.self) private var runner

  var body: some View {
    if let problem = runner.problem {
      SettingsCard {
        VStack(alignment: .leading, spacing: 0) {
          SettingsRow(title: "이 Mac에서 AI가 작업하지 못하고 있어요") {
            Button("다시 시도") { runner.start() }
          }
          Text(problem)
            .font(.callout.monospaced())
            .foregroundStyle(.secondary)
            .textSelection(.enabled)
            .padding(.horizontal, 16)
            .padding(.bottom, 12)
        }
      }
    }
    let linked = runner.linked
    if linked.isEmpty {
      Text("이 Mac에 연결한 폴더가 없어요. 앱 폴더로 프로젝트를 만들거나 프로젝트의 설정에서 이 Mac을 연결해 주세요.")
        .foregroundStyle(.secondary)
    } else {
      Text("이 Mac에서 Nod를 켜 둔 동안 AI가 이 폴더들에서 작업해요.").foregroundStyle(.secondary)
      SettingsCard {
        ForEach(linked) { row(of: $0) }
      }
    }
  }

  private func row(of linked: LinkedFolder) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      SettingsRow(
        title: linked.project?.name ?? "볼 수 없는 프로젝트",
        guide: guide(of: linked),
      ) {
        Button { Task { await unlink(linked) } } label: {
          BusyLabel(title: "연결 끊기", isBusy: errands.isRunning(linked.id))
        }
        .disabled(errands.isRunning(linked.id))
      }
      RefusalLabel(reason: errands.refusals[linked.id])
        .padding(.horizontal, 16)
        .padding(.bottom, errands.refusals[linked.id] == nil ? 0 : 12)
    }
  }

  private func guide(of linked: LinkedFolder) -> String {
    let path = linked.folder.shortPath
    guard let project = linked.project else { return path }
    if !runner.serves(project) {
      return "\(path)\n지금은 이 Mac에서 이 프로젝트의 AI 작업을 하지 않아요."
    }
    return [path, (runner.leads(project) ? project.mac?.value1 : project.myMac?.value1)?.problem]
      .compactMap(\.self).joined(separator: "\n")
  }

  private func unlink(_ linked: LinkedFolder) async {
    await errands.runOnce(linked.id) { try await runner.unlink(linked.id) }
  }
}
#endif
