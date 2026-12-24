import PDDServerApi
import SwiftUI

/// 적은 글을 어느 프로젝트에 올릴지 골라요.
struct ComposedProject: View {
  let window: WindowDesk

  private var chosen: Binding<String> {
    Binding { window.composer.project.live.project } set: {
      window.composer.project = window.project($0)
    }
  }

  var body: some View {
    let name = window.workspace.project(chosen.wrappedValue)?.name ?? ""
    Menu {
      Picker("올릴 프로젝트", selection: chosen) {
        ForEach(window.workspace.projects, id: \.id) { project in
          Text(project.name).tag(project.id)
        }
      }
      .pickerStyle(.inline)
    } label: {
      Label(name, systemImage: "folder").truncationMode(.middle)
    }
    .menuStyle(.button)
    .buttonStyle(.pill(isSelected: false))
    .accessibilityLabel("올릴 프로젝트, \(name)")
  }
}
