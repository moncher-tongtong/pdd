import SwiftUI

/// 속성의 값이에요. 가리켜서 이름을 볼 수 없는 기기에서는 이름을 함께 적어요.
struct PropertyText: View {
  /// 줄마다 되풀이되거나 값에 이미 들어 있는 이름이면 없어요.
  let title: String?
  let value: String

  var body: some View {
    if let title, !Device.showsHelp {
      ViewThatFits(in: .horizontal) {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
          Text(title).foregroundStyle(.secondary)
          Spacer(minLength: 0)
          Text(value)
        }
        VStack(alignment: .leading, spacing: 2) {
          Text(title).foregroundStyle(.secondary)
          Text(value)
        }
      }
    } else {
      Text(value)
    }
  }
}
