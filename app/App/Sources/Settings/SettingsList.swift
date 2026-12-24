import SwiftUI

/// 설정의 묶음을 골라요. J와 K, 화살표로도 옮겨요.
struct SettingsList: View {
  /// 옆에 펼쳐 둔 묶음이에요. 목록만 보이면 없어요.
  let current: SettingsSection?
  let session: Session
  let project: ProjectDesk
  let open: (SettingsSection) -> Void
  @Environment(\.nearbyHost) private var nearbyHost

  private var groups: [(title: String, sections: [SettingsSection])] {
    guard let directory = session.directory.value else { return [] }
    return SettingsSection.groups(
      of: project.live.project,
      in: directory,
      isHost: nearbyHost != nil,
    )
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 1) {
      ForEach(groups, id: \.sections) { group in
        SidebarHeading(title: group.title)
        ForEach(group.sections, id: \.self) { section in
          Button { open(section) } label: {
            HStack(spacing: 8) {
              Image(systemName: section.symbol).glyphColumn().foregroundStyle(.secondary)
                .accessibilityHidden(true)
              Text(section.title)
              if current == nil {
                Spacer()
                Image(systemName: "chevron.right")
                  .font(.footnote.weight(.semibold))
                  .foregroundStyle(.tertiary)
                  .accessibilityHidden(true)
              }
            }
          }
          .buttonStyle(.quietRow(isSelected: section == current))
        }
      }
      Spacer()
    }
    .padding(.horizontal, current == nil ? 12 : 10)
    .onKey { key in
      switch key {
      case "j",
           .downArrow: move(by: 1)
      case "k",
           .upArrow: move(by: -1)
      default: return false
      }
      return true
    }
  }

  private func move(by offset: Int) {
    let sections = groups.flatMap(\.sections)
    guard let index = sections.firstIndex(where: { $0 == current }) else { return }
    if sections.indices.contains(index + offset) {
      open(sections[index + offset])
    }
  }
}
