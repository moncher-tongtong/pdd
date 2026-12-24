import SwiftUI

/// 설정을 여는 버튼에 놓는 내 얼굴이에요. 아직 계정이 없으면 빈 사람이에요.
struct AccountFace: View {
  let name: String?

  var body: some View {
    Group {
      if let name {
        Avatar(name: name)
      } else {
        Image(systemName: "person.crop.circle")
      }
    }
    .accessibilityLabel("설정")
  }
}
