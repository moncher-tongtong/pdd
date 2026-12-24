import SwiftUI

/// 앱의 밝기를 골라요.
struct AppearanceSettings: View {
  @AppStorage(Appearance.key) private var appearance: Appearance = .system

  var body: some View {
    SettingsCard {
      SettingsRow(title: "화면 밝기", guide: "이 Mac에서 여는 모든 창에 적용해요.") {
        Picker("화면 밝기", selection: $appearance) {
          ForEach(Appearance.allCases, id: \.self) { Text($0.label) }
        }
        .pickerStyle(.menu)
        .labelsHidden()
        .fixedSize()
      }
    }
    .onChange(of: appearance) { appearance.apply() }
  }
}
