#if os(macOS)
import Foundation

extension FileHandle {
  /// 파이프에 들어오는 대로 내놓아요. `bytes`는 버퍼가 차거나 닫힐 때까지 기다려서 떠 있는 프로그램의 말을 듣지 못해요.
  var incoming: AsyncStream<UInt8> {
    let (stream, continuation) = AsyncStream<UInt8>.makeStream()
    readabilityHandler = { handle in
      let data = handle.availableData
      if data.isEmpty {
        continuation.finish()
      }
      for byte in data {
        continuation.yield(byte)
      }
    }
    continuation.onTermination = { _ in self.readabilityHandler = nil }
    return stream
  }
}
#endif
