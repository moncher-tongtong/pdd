import PDDApi
import SwiftUI

/// 선의 종류예요. 종류마다 선과 화살촉의 모양이 달라요.
enum LinkSort: Hashable {
  case flow
  case navigate
  case trigger
  case data

  var label: String {
    switch self {
    case .flow: "흐름"
    case .navigate: "이동"
    case .trigger: "호출"
    case .data: "데이터"
    }
  }

  var stroke: StrokeStyle {
    switch self {
    case .flow,
         .navigate: StrokeStyle(lineWidth: 1.5)
    case .trigger: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [1.5, 4])
    case .data: StrokeStyle(lineWidth: 1.5, dash: [5, 4])
    }
  }
}

extension LinkSort {
  init(_ kind: Components.Schemas.BondKind) {
    self =
      switch kind {
      case .flow: .flow
      case .data: .data
      }
  }

  init(_ kind: Components.Schemas.LinkKind) {
    self =
      switch kind {
      case .navigate: .navigate
      case .trigger: .trigger
      case .data: .data
      }
  }
}
