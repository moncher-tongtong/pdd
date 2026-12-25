import Foundation
import PDDApi

typealias Prd = Components.Schemas.PrdDto

/// 사람이 결정해야 에이전트가 다음으로 가는 일 하나예요. 서버는 task라고 불러요. 워크스페이스에서 모아 받은 것과 프로젝트에서 하나씩 받은 것을 함께 다뤄요.
struct Decision: Identifiable, Equatable {
  /// 결정의 id는 프로젝트마다 따로 붙어서, 다른 프로젝트의 것과 겹칠 수 있어요.
  struct ID: Hashable {
    let project: String
    let id: String
  }

  enum Kind {
    case ask
    case prd
    /// 만든 것을 보고 합쳐요.
    case merge
    /// 멈춘 구현을 이어서 만들게 해요.
    case build
    /// 앱의 서버 구성과 비용을 확정해요.
    case hosting
  }

  enum State {
    case waiting
    case approved
    case returned
    /// 결정하기 전에 내용이 바뀌어서 서버가 거뒀어요.
    case withdrawn
  }

  struct Ask: Equatable {
    let question: String
    let why: String
  }

  struct Vote: Equatable {
    let member: String
    let name: String
    let approve: Bool
    let note: String?
    /// 1970년부터 센 초예요.
    let createdAt: Double
  }

  struct Need: Equatable {
    let label: String
    let count: Double
    let done: Double
  }

  let id: ID
  let kind: Kind
  let state: State
  let requestId: String
  /// 어느 요청의 결정인지예요.
  let label: String
  /// 무엇을 결정하는지예요.
  let topic: String
  let createdAt: Date
  let ask: Ask?
  /// 구현을 저절로 이어 가지 못한 까닭이에요.
  let reason: String?
  let votes: [Vote]
  let needs: [Need]
  /// 기다리는 동안 필요한 결정 가운데 모인 몫이에요. 0부터 1까지예요.
  let progress: Double?
  /// 답 칸에 미리 적어 둘 답이에요.
  let proposed: String?
  /// 지금 내가 결정할 수 없는 까닭이에요.
  let blocked: String?
  /// AI가 이 결정을 받아 지금 하는 일이에요.
  let doing: String?
  /// 모아 받은 것에는 없어요.
  let prd: Prd?
  /// 합치기 전에 화면으로 확인할 규칙이에요. 모아 받은 것에는 없어요.
  let toSee: [Components.Schemas.ScreenRuleDto]?
  /// 확정할 서버 구성이에요. 모아 받은 것에는 없어요.
  let serverPlan: Components.Schemas.ServerPlanDto?
}
