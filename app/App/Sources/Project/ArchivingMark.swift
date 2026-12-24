import SwiftUI

/// 프로젝트의 줄에서 보관하고 있다는 표시예요.
struct ArchivingMark: View {
  let lifecycle: LifecycleDesk

  var body: some View {
    if lifecycle.errand.running == .archive {
      ProgressView().controlSize(.mini).accessibilityLabel("보관하고 있어요")
    }
  }
}
