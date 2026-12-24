import SwiftUI

/// 연 것의 속성을 오른쪽에 여닫는 도구 막대의 버튼이에요.
struct PropertiesToggle: View {
  let panel: SidePanel

  var body: some View {
    Toggle(
      "속성",
      systemImage: "sidebar.trailing",
      isOn: Binding { panel.isShowing(.properties) } set: { _ in panel.toggle(.properties) },
    )
    .help("속성", keys: SidePanel.Kind.properties.keys)
  }
}
