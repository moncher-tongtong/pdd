import PDDServerApi
import SwiftUI

/// 프로젝트나 조직에서 스스로 나가요. 그래서 보던 워크스페이스까지 볼 수 없게 됐으면, 볼 수 없다고 알리지 않고 갈 곳을 고르게 해요.
@MainActor
struct PlaceLeaver: DynamicProperty {
  @Environment(\.openedPlace) private var opened

  /// `leave`는 나갔으면 참을 돌려줘요.
  func callAsFunction(_ session: Session, _ leave: () async -> Bool) async {
    let workspace = opened.wrappedValue.flatMap { session.directory.value?.workspace(at: $0) }
    guard await leave() else { return }
    await session.directory.refresh()
    if session.directory.value?.workspace(workspace?.id) == nil {
      opened.wrappedValue = nil
    }
  }
}
