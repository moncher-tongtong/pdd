import PDDServerApi
import SwiftUI

/// 이 프로젝트에서 내가 시킨 일을 할 Mac이 없거나 꺼져 있거나 일하지 못하면, 보던 화면 위에서 알려요.
struct MacNotice: View {
  let project: Components.Schemas.ProjectDto?
  let window: WindowDesk
  #if os(macOS)
  @Environment(Runner.self) private var runner
  #endif

  var body: some View {
    if let project, let problem = problem(of: project) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        Image(systemName: "exclamationmark.triangle")
          .foregroundStyle(Theme.returned)
          .accessibilityHidden(true)
        VStack(alignment: .leading, spacing: 2) {
          // 프로젝트가 여럿이면 어느 프로젝트의 Mac인지 적어요.
          Text(
            [window.shownName(of: project.id), problem].compactMap(\.self)
              .joined(separator: " · ")
          )
          if let remedy = remedy(for: project) {
            Text(remedy).foregroundStyle(.secondary)
          }
        }
        .fixedSize(horizontal: false, vertical: true)
        #if os(macOS)
        if isStopped(project) {
          Spacer(minLength: 0)
          Button("이유 보기") { window.open(SettingsSection.mac.id, on: .settings) }
        }
        #endif
      }
      .font(.callout)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 20)
      .padding(.vertical, 8)
    }
  }

  private func problem(of project: Components.Schemas.ProjectDto) -> String? {
    #if os(macOS)
    // 앱을 켜 둔 이 Mac이 꺼져 있다고 하지 않아요.
    if isMissing(project) {
      return "이 Mac에 연결한 폴더가 없어요"
    }
    if isStopped(project) {
      return "이 Mac에서 AI가 작업하지 못하고 있어요"
    }
    if isStarting(project) {
      return "이 Mac을 연결하고 있어요"
    }
    #endif
    return project.problem
  }

  private func remedy(for project: Components.Schemas.ProjectDto) -> String? {
    guard let mac = project.myMac?.value1 else {
      return project.mac == nil
        ? "프로젝트의 관리자가 설정에서 Mac을 연결하면 AI가 작업해요."
        : "Mac의 Nod에서 이 프로젝트의 설정을 열어 내 Mac을 연결하면 내가 요청한 작업을 AI가 해요."
    }
    #if os(macOS)
    if isMissing(project) {
      return runner.leads(project)
        ? "프로젝트의 관리자가 설정에서 폴더를 다시 고르면 AI가 작업을 계속해요."
        : "설정에서 폴더를 다시 고르면 AI가 작업을 계속해요."
    }
    if runner.serves(project) {
      return nil
    }
    #endif
    return mac.online ? nil : "그 Mac에서 Nod를 켜면 AI가 작업을 계속해요."
  }

  #if os(macOS)
  /// 서버는 이 Mac에 맡겼는데 이 Mac에는 이은 폴더가 없는지예요. 보관한 프로젝트의 연결을 끊었다가 되살리면 이래요.
  private func isMissing(_ project: Components.Schemas.ProjectDto) -> Bool {
    runner.serves(project) && runner.served[project.id] == nil
  }

  private func isStopped(_ project: Components.Schemas.ProjectDto) -> Bool {
    runner.served[project.id] != nil && runner.problem != nil
  }

  private func isStarting(_ project: Components.Schemas.ProjectDto) -> Bool {
    runner.served[project.id] != nil && runner.isOn && project.myMac?.value1.online == false
  }
  #endif
}
