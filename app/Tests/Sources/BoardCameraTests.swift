import CoreGraphics
import Testing
@testable import PDD

struct BoardCameraTests {
  private let viewport: CGSize = .init(width: 800, height: 600)

  /// 판의 한 자리에 보이는 내용의 자리예요.
  private func content(at point: CGPoint, through camera: BoardCamera) -> CGPoint {
    CGPoint(
      x: (camera.origin.x + point.x) / camera.scale,
      y: (camera.origin.y + point.y) / camera.scale,
    )
  }

  @Test(arguments: [CGSize(width: 100, height: 80), CGSize(width: 1000, height: 400)])
  func `맞춰 놓으면 내용이 다 들어오고 한가운데에 와요`(_ size: CGSize) {
    let camera = BoardCamera.fitting(size, in: viewport)
    let middle = content(at: CGPoint(x: 400, y: 300), through: camera)
    #expect(camera.scale <= BoardCamera.natural)
    #expect(CGRect(origin: camera.origin, size: viewport).contains(
      CGRect(x: 0, y: 0, width: size.width * camera.scale, height: size.height * camera.scale)
    ))
    #expect(abs(middle.x - size.width / 2) < 0.001)
    #expect(abs(middle.y - size.height / 2) < 0.001)
  }

  @Test
  func `길어서 다 보이면 글자를 읽을 수 없는 내용은 맨 위부터 보여 줘요`() {
    let camera = BoardCamera.fitting(CGSize(width: 400, height: 9000), in: viewport)
    #expect(camera.scale == BoardCamera.natural)
    #expect(camera.origin.y < 0)
  }

  @Test(arguments: [0.01, 0.8, 1.5, 100])
  func `더 키우거나 줄일 수 없는 만큼 벌려도 손가락 아래에 있던 것은 그 자리에 머물러요`(_ factor: Double) {
    let camera = BoardCamera(scale: 1, origin: CGPoint(x: 120, y: -40))
    let anchor = CGPoint(x: 620, y: 90)
    let scaled = camera.scaled(by: factor, around: anchor)
    let before = content(at: anchor, through: camera)
    let after = content(at: anchor, through: scaled)
    #expect(scaled.scale != 1)
    #expect(abs(after.x - before.x) < 0.001)
    #expect(abs(after.y - before.y) < 0.001)
  }

  @Test
  func `내용이 손가락을 따라와요`() {
    let camera = BoardCamera(scale: 1.6, origin: CGPoint(x: 120, y: -40))
    let dragged = camera.dragged(by: CGPoint(x: 30, y: -50))
    let held = content(at: CGPoint(x: 100, y: 200), through: camera)
    let after = content(at: CGPoint(x: 130, y: 150), through: dragged)
    #expect(abs(after.x - held.x) < 0.001)
    #expect(abs(after.y - held.y) < 0.001)
  }

  @Test
  func `멀리 튕겨도 화면 한가운데에는 내용이 남고, 내용 위에서는 간 데서 멈춰요`() {
    let size = CGSize(width: 1000, height: 500)
    let middle = CGPoint(x: 400, y: 300)
    let lost = BoardCamera(scale: 2, origin: CGPoint(x: -3000, y: 5000))
    #expect(content(at: middle, through: lost.kept(on: size, in: viewport))
      == CGPoint(x: 0, y: 500))
    let near = BoardCamera(scale: 2, origin: CGPoint(x: 900, y: 100))
    #expect(near.kept(on: size, in: viewport) == near)
  }
}
