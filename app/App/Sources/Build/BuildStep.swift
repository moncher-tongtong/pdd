import Foundation
import PDDApi

/// 에이전트가 만들면서 한 일 하나예요.
struct BuildStep: Identifiable, Equatable {
  typealias Kind = Components.Schemas.BuildStepKind

  /// 몇 번째로 한 일인지예요. 뒤에 더해지기만 해서 같은 일은 늘 같은 번째예요.
  let id: Int
  let kind: Kind
  let at: Date
  let text: String
  /// 고친 파일이면 무엇을 고쳤는지예요.
  let patch: Patch?
}

extension BuildStep {
  init(_ step: Components.Schemas.BuildStepDto, id: Int) {
    self.id = id
    kind = step.kind.value1
    at = Date(timeIntervalSince1970: step.at)
    text = step.text
    patch = step.detail.map(Patch.init(edit:))
  }
}
