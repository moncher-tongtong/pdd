import SwiftUI

/// 가까이에서 찾은 프로젝트와, 찾지 못하면 그 까닭이에요.
struct NearbyRows: View {
  let projects: [NearbyProject]
  let isBlocked: Bool
  let opening: NearbyProject.ID?
  let missing: NearbyProject?
  let locate: (NearbyProject) -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: 6) {
        Text("가까이 있는 프로젝트")
        if !isBlocked {
          ProgressView().controlSize(.mini).accessibilityLabel("찾고 있어요")
        }
      }
      .font(.subheadline)
      .foregroundStyle(.secondary)
      .padding(.leading, 8)
      .padding(.bottom, 4)
      ForEach(projects) { project in
        Button { locate(project) } label: {
          NearbyRow(project: project, isOpening: opening == project.id)
        }
        .buttonStyle(.quietRow(isSelected: false))
        .disabled(opening != nil)
      }
      if let missing {
        RefusalLabel(reason: "\(missing.name) 프로젝트가 있는 Mac을 찾지 못했어요. 잠들었거나 꺼졌을 수 있어요.")
          .padding(8)
      }
      if isBlocked {
        SettingsCard { LocalNetworkNotice(title: "같은 네트워크를 볼 수 없어요") }.padding(8)
      } else if projects.isEmpty {
        Text("프로젝트가 있는 Mac에서 설정의 ‘다른 기기’를 켜면 여기에 보여요.")
          .foregroundStyle(.secondary)
          .padding(.horizontal, 8)
      }
    }
    .padding(.horizontal, -8)
  }
}

private struct NearbyRow: View {
  let project: NearbyProject
  let isOpening: Bool

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: "macbook")
        .glyphColumn(width: 18)
        .foregroundStyle(.secondary)
        .accessibilityHidden(true)
      NameRow {
        Text(project.name).frame(maxWidth: .infinity, alignment: .leading)
        Text(project.mac).font(.callout).foregroundStyle(.secondary)
      }
      if isOpening {
        ProgressView().controlSize(.mini)
      }
    }
    .oneLine()
    .padding(.vertical, 3)
  }
}
