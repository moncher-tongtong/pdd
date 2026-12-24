import PDDServerApi
import SwiftUI

/// 프로젝트의 이름과, 누가 볼 수 있는지를 정해요.
struct ProjectSettings: View {
  private enum Row {
    case name
    case sight
  }

  let project: Components.Schemas.ProjectDto
  let session: Session
  @State private var errands: RowErrands<Row> = .init()
  @State private var isOpening = false

  /// 들어온 사람이 무엇을 할 수 있는지 알고 열도록, 모두에게 여는 것은 묻고 나서 바꿔요.
  private var isPrivate: Binding<Bool> {
    Binding { project._private } set: { isPrivate in
      if isPrivate {
        Task { await save(.sight) { $0._private = true } }
      } else {
        isOpening = true
      }
    }
  }

  var body: some View {
    if let locked = project.locked {
      Label(locked, systemImage: "lock").foregroundStyle(.secondary)
    }
    SettingsCard {
      SavedNameRow(
        name: project.name,
        isSaving: errands.isRunning(.name),
        refusal: errands.refusals[.name],
      ) { name in
        await save(.name) { $0.name = name }
      }
      VStack(alignment: .leading, spacing: 0) {
        SettingsRow(title: "누가 볼 수 있나요") {
          SavingMark(isSaving: errands.isRunning(.sight))
          Picker("누가 볼 수 있나요", selection: isPrivate) {
            Text("초대한 사람만").tag(true)
            Text("워크스페이스 모두").tag(false)
          }
          .menuLine()
        }
        VStack(alignment: .leading, spacing: 8) {
          Text(
            project._private
              ? "초대하지 않은 구성원에게는 이 프로젝트가 있는지도 보이지 않아요. 워크스페이스의 관리자는 이름을 보고 관리자로 들어올 수 있어요."
              : "워크스페이스의 구성원이면 이 프로젝트를 보고 스스로 들어와요."
          )
          .font(.callout)
          .foregroundStyle(.secondary)
          RefusalLabel(reason: errands.refusals[.sight])
        }
        .padding(.horizontal, 16)
        .padding(.bottom, 12)
      }
    }
    .disabled(project.locked != nil)
    .confirmationDialog(
      "워크스페이스 모두에게 열까요?",
      isPresented: $isOpening,
      titleVisibility: .visible,
    ) {
      Button("모두에게 열기") { Task { await save(.sight) { $0._private = false } } }
    } message: {
      Text(
        "들어온 사람은 누구나 이 프로젝트에 이은 Mac에서 AI에게 일을 시키고 main에 합칠 수 있어요. 배포를 설정했으면 앱과 서버도 내보낼 수 있어요."
      )
    }
  }

  /// 서버가 둘을 함께 받아서, 앞서 시킨 것이 끝난 뒤의 프로젝트에 고쳐 보내요.
  private func save(
    _ row: Row,
    _ change: @escaping (inout Components.Schemas.ProjectFormDto) -> Void,
  ) async {
    await errands.run(row) { [project, session] in
      let latest = session.directory.value?.project(project.id) ?? project
      var form = Components.Schemas.ProjectFormDto(name: latest.name, _private: latest._private)
      change(&form)
      _ = try await session.server.client.putProject(
        path: .init(id: project.id),
        body: .json(form),
      )
      .ok
      await session.directory.refresh()
    }
  }
}
