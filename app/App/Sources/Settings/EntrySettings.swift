import PDDServerApi
import SwiftUI

/// 들어간 프로젝트가 없는 워크스페이스에서 시트로 여는 설정이에요. 프로젝트의 묶음만 없고 나머지는 같아요.
struct EntrySettings: View {
  /// 워크스페이스의 id예요.
  let workspace: String
  let session: Session
  @State private var opened: [SettingsSection] = []
  @Environment(\.horizontalSizeClass) private var width
  @Environment(\.verticalSizeClass) private var height
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    switch Arrangement(width: width, height: height) {
    case .sidebar:
      VStack(spacing: 0) {
        screen(.sidebar, at: opened.last)
        Theme.hairline.frame(height: 1)
        HStack {
          Spacer()
          Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction)
        }
        .padding(16)
      }
      .formSheet(width: 860, height: 600)

    case .tabs:
      NavigationStack(path: $opened) {
        screen(.tabs, at: nil)
          .toolbar { Button("닫기", systemImage: "xmark") { dismiss() } }
          .navigationDestination(for: SettingsSection.self) { screen(.tabs, at: $0) }
      }
      .touchDefaults()
    }
  }

  private func screen(
    _ arrangement: Arrangement,
    at section: SettingsSection?,
  ) -> some View {
    SettingsScreen(
      session: session,
      place: WindowPlace(workspace: workspace),
      project: nil,
      arrangement: arrangement,
      opened: section?.id,
    ) { opened = [$0] }
  }
}
