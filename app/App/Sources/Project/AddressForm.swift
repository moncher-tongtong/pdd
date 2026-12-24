import SwiftUI

/// 다른 곳에 떠 있는 서버의 주소를 적어요.
struct AddressForm: View {
  let open: (WindowPlace) -> Void
  @State private var address = ""
  @Environment(\.dynamicTypeSize) private var typeSize

  private var place: WindowPlace? {
    WindowPlace(address: address)
  }

  var body: some View {
    let row = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
      : AnyLayout(HStackLayout(spacing: 8))
    row {
      TextField("서버 주소", text: $address, prompt: Text(verbatim: "https://pdd.example.com"))
        .field(for: .address)
        .textFieldStyle(.plain)
        .fieldBox()
        .frame(idealWidth: 260)
        .onSubmit(connect)
      Button("연결", action: connect)
        .mainButton()
        .disabled(place == nil)
    }
  }

  private func connect() {
    if let place {
      open(place)
    }
  }
}
