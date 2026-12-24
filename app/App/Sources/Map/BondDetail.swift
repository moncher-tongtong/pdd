import PDDApi
import SwiftUI

/// 결합 하나와 그 결합을 만든 코드의 연결이에요.
struct BondDetail: View {
  let bond: Bond
  let map: ProductMap
  let desk: MapDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(LinkSort(bond.kind.value1).label).font(.callout).foregroundStyle(.secondary)
      HStack(spacing: 8) {
        jump(bond.from)
        Image(systemName: "arrow.right").foregroundStyle(.tertiary).accessibilityHidden(true)
        jump(bond.to)
      }
      .font(.title3)
      .fontWeight(.semibold)
    }
    RuleList(rules: map.rules(bond.rules))
    DetailSection(title: "코드의 근거") {
      ForEach(bond.basis, id: \.self) { basis in
        Text("\(name(of: basis.from)) → \(name(of: basis.to))")
      }
    }
  }

  private func jump(_ id: String) -> some View {
    Button(map.label(of: id) ?? id) { desk.pick(.node(id)) }.buttonStyle(.touch(.plain))
  }

  /// 화면 안의 요소는 화면의 이름을 앞에 붙여요.
  private func name(of id: String) -> String {
    let part = map.parts.first { $0.id == id }
    let parent = map.parts.first { $0.id == part?.parent }
    return [parent?.label, part?.label].compactMap(\.self).joined(separator: " › ")
  }
}
