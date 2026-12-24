import PDDServerApi
import SwiftUI

/// 이 프로젝트의 일을 하는 Mac이에요. 프로젝트의 관리자가 자기 Mac으로 바꿔요.
struct ProjectMacSettings: View {
  let project: Components.Schemas.ProjectDto
  #if os(macOS)
  @State private var app: AppFolder?
  @Environment(Runner.self) private var runner
  #endif

  private var guide: String {
    guard let mac = project.mac?.value1 else { return project.macStatus }
    return "\(project.macStatus)\n이은 사람: \(mac.owner)"
  }

  var body: some View {
    SettingsCard {
      SettingsRow(title: "일하는 Mac", guide: guide) {
        #if os(macOS)
        if project.linkable {
          FolderOpener(
            title: runner.serves(project) ? "폴더 다시 고르기" : "이 Mac에 잇기",
            target: .existing(project),
          ) { _ in } ask: { app = $0 }
        }
        #endif
      }
    }
    #if os(macOS)
    .sheet(item: $app) { LinkSheet(app: $0, target: .existing(project)) { _ in } }
    #endif
  }
}
