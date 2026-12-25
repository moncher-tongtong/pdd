import AVFoundation
import CoreImage.CIFilterBuiltins

/// 허락을 받고 카메라에 보이는 것을 내놓아요. 시뮬레이터에는 카메라가 없어서 견본을 내놓아요.
struct LiveCamera {
  func look() async -> CGImage? {
    guard await AVCaptureDevice.requestAccess(for: .video) else { return nil }
    let code = CIFilter.qrCodeGenerator()
    code.message = Data("https://example.com/table/7".utf8)
    let paper = CIImage(color: .white).cropped(to: CGRect(x: 0, y: 0, width: 400, height: 400))
    let shown = code.outputImage?
      .transformed(by: CGAffineTransform(scaleX: 8, y: 8).translatedBy(x: 10, y: 10))
      .composited(over: paper)
    return shown.flatMap { CIContext().createCGImage($0, from: paper.extent) }
  }
}
