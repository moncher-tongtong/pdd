import SwiftUI

/// 화면의 맨 위에 붙는 띠예요. 제목 자리를 다른 것이 쓰는 화면은 여기에 프로젝트의 이름을 적어요.
struct SpotBar: View {
  let projectName: String?
  let status: Live.Status

  var body: some View {
    VStack(spacing: 0) {
      if let projectName {
        Text(projectName).font(.footnote).foregroundStyle(.secondary).oneLine()
          .padding(.horizontal, 8)
          .frame(maxWidth: .infinity, alignment: .leading)
      }
      ConnectionNotice(status: status)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
    .padding(.horizontal, 12)
  }
}
