import CoreGraphics
import Foundation

/// 카메라가 보는 대로 내용을 놓는 판이에요. 옮기고 키우는 셈은 OS마다 같고, 손짓을 받아 놓는 것만 달라요.
@MainActor
protocol BoardStage: AnyObject {
  var zoom: BoardZoom { get }
  /// 키우지 않은 내용의 크기예요.
  var content: CGSize { get set }
  /// 가리지 않고 보이는 자리의 크기예요.
  var viewport: CGSize { get }
  var camera: BoardCamera { get }
  /// 처음 자리를 잡았는지예요.
  var isPlaced: Bool { get set }
  var gliding: Task<Void, Never>? { get set }
  /// 보이게 옮긴 곳과 그때 보이던 자리의 크기예요. 사람이 판을 옮기면 비워요.
  var revealed: (rect: CGRect, viewport: CGSize)? { get set }

  func place(_ camera: BoardCamera)
}

extension BoardStage {
  /// 크기를 알게 되면 처음 한 번 맞춰 놓아요. 그 뒤에 옆 칸이 열려 좁아지면, 보이게 옮겼던 곳이 가려져서 다시 옮겨요.
  func settle() {
    if !isPlaced, viewport.width > 0, viewport.height > 0 {
      isPlaced = true
      place(.fitting(content, in: viewport))
    }
    if let revealed, revealed.viewport != viewport {
      reveal(revealed.rect)
    }
  }

  /// 사람이 판을 옮기기 시작했을 때예요.
  func release() {
    gliding?.cancel()
    revealed = nil
  }

  /// 내용의 크기가 바뀌어 하나도 보이지 않게 되면 다시 맞춰요.
  func resize(to size: CGSize) {
    guard size != content else { return }
    let kept = camera
    content = size
    place(!isPlaced || kept.shows(size, in: viewport) ? kept : .fitting(size, in: viewport))
  }

  func zoom(by factor: Double) {
    release()
    let center = CGPoint(x: viewport.width / 2, y: viewport.height / 2)
    glide(to: camera.scaled(by: factor, around: center))
  }

  /// 한 곳을 두 번 두드렸을 때예요. 본래 크기가 아니면 그 자리를 본래 크기로, 본래 크기면 다 보이게 놓아요.
  func zoom(at anchor: CGPoint) {
    release()
    let natural = BoardCamera.natural
    glide(
      to: zoom.scale == natural
        ? .fitting(content, in: viewport)
        : camera.scaled(by: natural / zoom.scale, around: anchor)
    )
  }

  func fit() {
    release()
    glide(to: .fitting(content, in: viewport))
  }

  /// 보일 곳이 없어지면 판이 좁아져도 옛 자리를 따라가지 않아요.
  func reveal(_ rect: CGRect?) {
    revealed = rect.map { (rect: $0, viewport: viewport) }
    guard let rect else { return }
    let target = camera.revealing(rect, in: viewport)
    if target != camera {
      glide(to: target)
    }
  }

  private func glide(to target: BoardCamera) {
    let start = camera
    let began = ContinuousClock.now
    gliding?.cancel()
    gliding = Task {
      while !Task.isCancelled {
        let elapsed = min(1, (ContinuousClock.now - began) / .milliseconds(220))
        place(start.moved(toward: target, by: 1 - pow(1 - elapsed, 3)))
        guard elapsed < 1 else { return }
        do { try await Task.sleep(for: .milliseconds(8)) } catch { return }
      }
    }
  }
}
