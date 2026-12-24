import SwiftUI

/// 버튼의 글자예요. 시킨 일이 끝날 때까지 같은 자리에서 도는 표시를 보여 줘요.
struct BusyLabel: View {
  let title: String
  let isBusy: Bool

  var body: some View {
    Text(title)
      .opacity(isBusy ? 0 : 1)
      .overlay {
        if isBusy {
          ProgressView().controlSize(.small)
        }
      }
      .accessibilityValue(isBusy ? "하고 있어요" : "")
  }
}
