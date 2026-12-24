import PDDServerApi
import SwiftUI

/// 둘러보는 프로젝트 하나예요. 누가 관리하고 몇 명이 있는지 보고 들어가요.
struct BrowsedProjectRow: View {
  let project: WorkspaceProject
  let desk: WorkspaceDesk
  let join: () -> Void
  @Environment(\.dynamicTypeSize) private var typeSize

  private var managers: String {
    if project.managers.isEmpty {
      "관리자가 없어요"
    } else {
      "관리자 \(project.managers.joined(separator: ", "))"
    }
  }

  var body: some View {
    let isJoining = desk.errands.isRunning(.project(project.id))
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 8))
      : AnyLayout(HStackLayout(spacing: 12))
    VStack(alignment: .leading, spacing: 8) {
      row {
        VStack(alignment: .leading, spacing: 2) {
          HStack(spacing: 6) {
            Text(project.name).fontWeight(.medium)
            if project._private {
              Image(systemName: "lock")
                .font(.callout)
                .foregroundStyle(.secondary)
                .accessibilityLabel("초대한 사람만 봐요")
                .help("초대한 사람만 봐요")
            }
          }
          Text("\(managers) · \(project.people, format: .number)명")
            .font(.callout)
            .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if let enters = project.enters?.value1 {
          Button(action: join) {
            BusyLabel(title: enters == .manager ? "관리자로 들어가기" : "들어가기", isBusy: isJoining)
          }
          .accessibilityLabel("\(project.name) 프로젝트에 \(enters == .manager ? "관리자로 " : "")들어가기")
        } else {
          Text("들어가 있어요").font(.callout).foregroundStyle(.secondary)
        }
      }
      RefusalLabel(reason: desk.errands.refusals[.project(project.id)])
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 10)
  }
}
