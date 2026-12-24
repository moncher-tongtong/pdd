import PDDServerApi
import SwiftUI

/// 볼 프로젝트를 골라요. 갈 수 있는 곳이 프로젝트 하나뿐이면 고르게 하지 않고 바로 열어요.
struct ProjectChooser: View {
  let session: Session
  let directory: Directory
  @Binding var sheet: EntrySheet?
  let open: (WindowPlace) -> Void

  var body: some View {
    EntranceForm(title: "프로젝트 고르기", guide: nil, width: 440) {
      DirectoryRows(session: session, directory: directory, sheet: $sheet, open: open)
    }
    .onChange(of: directory.only, initial: true) {
      if let only = directory.only {
        open(WindowPlace(project: only))
      }
    }
  }
}
