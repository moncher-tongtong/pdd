import PDDServerApi
import SwiftUI

/// 둘러보는 프로젝트 하나예요. 누가 관리하고 몇 명이 있는지 보고 들어가요.
struct BrowsedProjectRow: View {
  let project: WorkspaceProject
  let desk: WorkspaceDesk
  let join: () -> Void

  private var managers: String {
    if project.managers.isEmpty {
      "관리자가 없어요"
    } else {
      "관리자 \(project.managers.joined(separator: ", "))"
    }
  }

  var body: some View {
    let isJoining = desk.errands.isRunning(.project(project.id))
    BrowserRow(refusal: desk.errands.refusals[.project(project.id)]) {
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 6) {
          Text(project.name).fontWeight(.medium)
          if project._private {
            Image(systemName: "lock")
              .font(.callout)
              .foregroundStyle(.secondary)
              .accessibilityLabel("초대받은 사람만 볼 수 있어요")
              .help("초대받은 사람만 볼 수 있어요")
          }
        }
        Text("\(managers) · \(project.people, format: .number)명")
          .font(.callout)
          .foregroundStyle(.secondary)
      }
    } control: {
      if let enters = project.enters?.value1 {
        Button(action: join) {
          BusyLabel(title: enters == .manager ? "관리자로 들어가기" : "들어가기", isBusy: isJoining)
        }
        .accessibilityLabel("\(project.name) 프로젝트에 \(enters == .manager ? "관리자로 " : "")들어가기")
      } else {
        Text("들어가 있어요").font(.callout).foregroundStyle(.secondary)
      }
    }
  }
}
