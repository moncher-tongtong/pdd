import SwiftUI

/// 프로젝트를 열기 전에 보는 화면이에요. 앱의 아이콘과 이름 아래에 할 일을 놓아요.
struct EntranceForm<Content: View>: View {
  let title: String
  let guide: String?
  let width: Double
  @ContentBuilder let content: Content

  var body: some View {
    CenteredForm(width: width, spacing: 28) {
      VStack(spacing: 6) {
        icon
        Text("Nod").font(.headline).foregroundStyle(.secondary).padding(.bottom, 12)
        Text(title).font(.title.weight(.semibold)).accessibilityAddTraits(.isHeader)
        if let guide {
          Text(guide).foregroundStyle(.secondary)
        }
      }
      .multilineTextAlignment(.center)
      .frame(maxWidth: .infinity)
      content.frame(maxWidth: .infinity)
    }
  }

  @ContentBuilder
  private var icon: some View {
    #if os(macOS)
    // 맥의 아이콘에는 둘레에 빈자리가 있어요.
    Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 80, height: 80)
      .accessibilityHidden(true)
    #else
    // 앱 아이콘을 내주는 API가 없어서, 빌드하면서 앱에 넣은 파일을 이름으로 찾아요.
    if let icon = UIImage(named: "AppIcon60x60") {
      Image(uiImage: icon).resizable().frame(width: 60, height: 60)
        .clipShape(.rect(cornerRadius: 14)).accessibilityHidden(true)
    }
    #endif
  }
}
