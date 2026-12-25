import CoreImage
import SwiftUI

struct Scanner: View {
  let camera: LiveCamera
  @State private var shown: CGImage?
  @State private var isRefused = false
  @State private var read = "없음"

  var body: some View {
    VStack {
      Group {
        if let shown {
          Image(shown, scale: 1, label: Text("카메라"))
        } else {
          Rectangle().fill(.black).accessibilityElement().accessibilityLabel("카메라")
        }
      }
      .frame(width: 300, height: 300)
      if isRefused {
        Text("설정에서 카메라를 허락해 주세요")
      }
      Button("켜기") {
        Task {
          shown = await camera.look()
          isRefused = shown == nil
        }
      }
      Button("찍기") { scan() }.disabled(shown == nil)
      Text("읽은 것 \(read)")
    }
    .navigationTitle("카메라")
  }

  /// Vision의 `DetectBarcodesRequest`는 시뮬레이터에서 던져요.
  private func scan() {
    guard let shown else { return }
    let codes = CIDetector(ofType: CIDetectorTypeQRCode, context: nil)?
      .features(in: CIImage(cgImage: shown)) ?? []
    read = codes.lazy.compactMap { ($0 as? CIQRCodeFeature)?.messageString }.first ?? "못 찾음"
  }
}
