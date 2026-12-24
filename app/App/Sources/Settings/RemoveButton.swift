import SwiftUI

/// 줄 끝에서 그 줄의 것을 지워요.
struct RemoveButton: View {
  let title: String
  let remove: () -> Void

  var body: some View {
    Button(title, systemImage: "trash", action: remove)
      .labelStyle(.iconOnly)
      .buttonStyle(.touch(.borderless))
      .tint(.secondary)
      .help(title)
  }
}
