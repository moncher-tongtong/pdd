import PDDServerApi
import SwiftUI

/// 조직에 워크스페이스를 만들고 바로 열어요.
struct NewWorkspaceForm: View {
  let organization: DirectoryOrganization
  let session: Session
  let open: (String) -> Void

  var body: some View {
    NamingForm(
      title: "워크스페이스 만들기",
      guide: "‘\(organization.title)’ 조직 안에서 프로젝트와 사람을 워크스페이스마다 나눠서 관리해요. 만든 뒤에 프로젝트와 사람을 추가할 수 있어요.",
      field: "워크스페이스 이름",
      session: session,
      make: { await session.makeWorkspace(named: $0, in: organization.id) },
      open: open,
    )
  }
}
