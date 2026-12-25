import PDDServerApi
import SwiftUI

/// 이 프로젝트의 일을 하는 Mac이에요. 프로젝트의 관리자가 자기 Mac으로 바꾸고, 앱이 GitHub에 있으면 다른 사람도 자기 Mac을 이어요.
struct ProjectMacSettings: View {
  let project: Components.Schemas.ProjectDto
  #if os(macOS)
  @State private var app: AppFolder?
  @State private var ownApp: AppFolder?
  @Environment(Runner.self) private var runner
  #endif

  private var guide: String {
    guard let mac = project.mac?.value1 else { return "연결한 Mac이 없어요" }
    return "\(mac.status)\n연결한 사람: \(mac.owner)"
  }

  /// 프로젝트의 Mac을 이은 사람은 그 Mac에서 자기 일도 해서, 따로 이을 것이 없어요.
  private var hasOwnRow: Bool {
    project.individual && project.mac?.value1.mine != true
  }

  var body: some View {
    SettingsCard {
      SettingsRow(title: "프로젝트 Mac", guide: guide) {
        #if os(macOS)
        if project.linkable {
          FolderOpener(
            title: runner.leads(project) ? "폴더 다시 고르기" : "이 Mac 연결하기",
            target: .existing(project),
          ) { _ in } ask: { app = $0 }
        }
        #endif
      }
      if hasOwnRow {
        SettingsRow(
          title: "내 Mac",
          guide: "\(project.macStatus)\n내가 AI에게 요청한 작업은 여기에 연결한 Mac에서 내 계정으로 해요.",
        ) {
          #if os(macOS)
          FolderOpener(
            title: runner.serves(project) ? "폴더 다시 고르기" : "이 Mac 연결하기",
            target: .mine(project),
          ) { _ in } ask: { ownApp = $0 }
          #endif
        }
      }
    }
    #if os(macOS)
    .sheet(item: $app) { LinkSheet(app: $0, target: .existing(project)) { _ in } }
    .sheet(item: $ownApp) { LinkSheet(app: $0, target: .mine(project)) { _ in } }
    #endif
  }
}
