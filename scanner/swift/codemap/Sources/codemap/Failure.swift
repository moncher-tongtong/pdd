import Foundation

/// 쓰는 사람에게 그대로 보여 줄 실패예요.
struct Failure: LocalizedError {
  let errorDescription: String?
}
