import PDDServerApi
import SwiftUI

/// 조직을 보고 바꾸는 묶음이에요. 서버를 띄운 사람에게만 보여요.
struct OrganizationSettings<Rows: View>: View {
  @ContentBuilder let rows: (Organization, OrganizationDesk) -> Rows
  @State private var desk: OrganizationDesk

  init(
    id: String,
    session: Session,
    @ContentBuilder rows: @escaping (Organization, OrganizationDesk) -> Rows,
  ) {
    self.rows = rows
    _desk = State(initialValue: OrganizationDesk(id, of: session))
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      if let organization = desk.organization.value {
        rows(organization, desk)
      } else {
        FeedNotice(problem: desk.organization.problem).frame(minHeight: 240)
      }
    }
    .task { await desk.follow() }
  }
}
