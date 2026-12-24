import SwiftUI
import UniformTypeIdentifiers

/// 열 프로젝트를 골라요. 앱의 저장소 폴더를 열거나 다른 곳에 떠 있는 서버에 붙어요.
struct ProjectPicker: View {
  let open: (Project) -> Void
  @Environment(Projects.self) private var projects
  @State private var isChoosingFolder = false
  @State private var isEnteringAddress = false

  var body: some View {
    VStack(alignment: .leading, spacing: 22) {
      VStack(alignment: .leading, spacing: 6) {
        Text("프로젝트 열기").font(.title.weight(.semibold))
        Text("앱의 저장소 폴더를 고르면 서버를 스스로 띄워요.").foregroundStyle(.secondary)
      }
      HStack(spacing: 8) {
        Button("폴더 열기", systemImage: "folder") { isChoosingFolder = true }
          .buttonStyle(.borderedProminent)
        Button("서버에 연결", systemImage: "network") { isEnteringAddress = true }
          .popover(isPresented: $isEnteringAddress, arrowEdge: .bottom) {
            AddressForm(open: open)
          }
      }
      .controlSize(.large)
      if !projects.recent.isEmpty {
        VStack(alignment: .leading, spacing: 2) {
          Text("최근에 연 것")
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .padding(.leading, 8)
            .padding(.bottom, 4)
          ForEach(projects.recent, id: \.self) { project in
            Button { open(project) } label: { ProjectRow(project: project) }
              .buttonStyle(.quietRow(isSelected: false))
              .contextMenu {
                Button("목록에서 빼기") { projects.forget(project) }
              }
          }
        }
        .padding(.horizontal, -8)
      }
      NearbyList(open: open)
    }
    .frame(width: 440)
    .fileImporter(isPresented: $isChoosingFolder, allowedContentTypes: [.folder]) { result in
      if case .success(let folder) = result {
        open(Project(folder: folder))
      }
    }
    .navigationTitle("PDD")
  }
}
