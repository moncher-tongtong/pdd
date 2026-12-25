import SwiftUI

/// 조직을 만들고, 함께 만들어진 첫 워크스페이스를 열어요.
struct NewOrganizationForm: View {
  let session: Session
  let open: (String) -> Void

  var body: some View {
    NamingForm(
      title: "조직 만들기",
      guide: "프로젝트와 사람을 함께 관리하는 곳이에요. 다른 조직의 사람에게는 보이지 않아요.",
      field: "조직 이름",
      session: session,
      make: session.makeOrganization,
      open: open,
    )
  }
}
