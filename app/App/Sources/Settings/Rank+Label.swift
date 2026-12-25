import PDDServerApi

extension Components.Schemas.Rank {
  var label: String {
    switch self {
    case .manager: "관리자"
    case .member: "구성원"
    case .guest: "게스트"
    }
  }
}
