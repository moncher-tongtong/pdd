import PDDServerApi
import SwiftUI

/// 프로젝트를 다른 워크스페이스로 옮기거나 보관해요. 내가 할 수 있는 것만 보여요.
struct LifecycleSettings: View {
  let project: Components.Schemas.ProjectDto
  let lifecycle: LifecycleDesk
  @State private var destination: Components.Schemas.DestinationDto?
  @State private var isMoving = false
  @State private var isArchiving = false

  var body: some View {
    Group {
      if !project.destinations.isEmpty {
        card(title: "다른 워크스페이스로 옮기기", guide: "사람과 규칙, 진행 중인 작업을 그대로 옮겨요.", deed: .move) {
          SavingMark(isSaving: lifecycle.errand.running == .move)
          destinations
        }
      }
      if project.archivable {
        card(title: "프로젝트 보관하기", guide: "다 쓴 프로젝트를 목록에서 숨겨 두고 다시 쓸 때 복원해요.", deed: .archive) {
          Button { isArchiving = true } label: {
            BusyLabel(title: "보관하기…", isBusy: lifecycle.errand.running == .archive)
          }
        }
      }
    }
    .disabled(lifecycle.errand.running != nil)
    .confirmationDialog(
      "‘\(project.name)’ 프로젝트를 다른 워크스페이스로 옮길까요?",
      isPresented: $isMoving,
      titleVisibility: .visible,
      presenting: destination,
    ) { destination in
      Button("옮기기") { Task { await lifecycle.move(to: destination.id) } }
    } message: { destination in
      Text(
        "옮길 곳: \(destination.title)\n프로젝트에 있는 사람은 그대로예요. 그중 옮길 워크스페이스의 구성원이 아닌 사람은 게스트가 돼요."
      )
    }
    .archiveDialog(for: project.name, isPresented: $isArchiving) {
      Task { await lifecycle.archive() }
    }
  }

  private var destinations: some View {
    PillMenu(title: "고르기") {
      ForEach(project.destinations, id: \.id) { destination in
        Button(destination.title) {
          self.destination = destination
          isMoving = true
        }
      }
    }
    .accessibilityLabel("옮길 워크스페이스 고르기")
  }

  private func card(
    title: String,
    guide: String,
    deed: LifecycleDesk.Deed,
    @ContentBuilder control: () -> some View,
  ) -> some View {
    SettingsCard {
      VStack(alignment: .leading, spacing: 0) {
        SettingsRow(title: title, guide: guide, control: control)
        RefusalLabel(reason: lifecycle.errand.refusal(of: deed))
          .padding(.horizontal, 16)
          .padding(.bottom, 12)
      }
    }
  }
}
