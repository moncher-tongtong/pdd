public import Core

/// 사진의 이름을 담아 두는 앨범이에요.
@MainActor
public protocol Album: AnyObject {
  var names: [String] { get }

  func add(_ name: String, events: any EventLog)
}
