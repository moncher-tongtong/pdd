import SwiftUI

/// 속성에 적는 때예요.
struct PropertyDate: View {
  let title: String
  let date: Date

  var body: some View {
    PropertyLine(
      title: title,
      value: date.formatted(.dateTime.year().month().day().hour().minute()),
    ) {
      Image(systemName: "calendar").accessibilityHidden(true)
    }
  }
}
