#if os(macOS)
import Foundation

extension String {
  /// 홈 폴더를 `~`로 줄여 보여 주는 경로예요.
  var shortPath: String {
    (self as NSString).abbreviatingWithTildeInPath
  }
}
#endif
