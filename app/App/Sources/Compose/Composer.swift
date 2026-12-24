import Observation
import PDDApi

/// 만들기 창에 적은 글을 들고 있다가 올려요. 아이디어와 작업이 같은 글을 써서, 둘 사이를 바꾸거나 올릴 프로젝트를 바꾸거나 창을 닫아도 남아 있어요.
@MainActor
@Observable
final class Composer {
  var draft: Draft = .init()
  /// 글을 올릴 프로젝트예요. 기능 맵의 자리는 그 프로젝트의 것이라서, 바꾸면 비워요.
  var project: ProjectDesk {
    didSet {
      if project !== oldValue {
        draft.place = nil
      }
    }
  }

  let errand: Errand<Composing.Kind> = .init()

  @ObservationIgnored private let toaster: Toaster

  init(project: ProjectDesk, toaster: Toaster) {
    self.project = project
    self.toaster = toaster
  }

  /// 새로 고른 자리가 없으면 적던 글에 붙은 자리를 지켜요. 적던 글이 없으면 앞서 고른 자리도 버려요.
  func open(in project: ProjectDesk, at place: MapPlace?) {
    self.project = project
    if place != nil || draft.isBlank {
      draft.place = place
    }
    errand.dismissRefusal()
  }

  /// 올렸으면 참이에요.
  func propose() async -> Bool {
    let place = draft.place.map(Components.Schemas.MapPlaceDto.init)
    return await errand.run(.idea) {
      let form = Components.Schemas.IdeaProposalDto(
        label: draft.label,
        body: draft.body,
        figma: draft.figma,
        place: place.map { .init(value1: $0) },
      )
      let idea = try await project.client.postIdea(body: .json(form)).created.body.json
      await project.ideas.refresh()
      draft = Draft()
      toaster.show("아이디어를 올렸어요", detail: idea.label, at: project.spot(.ideas, idea.id))
    }
  }

  /// 시작한 요청의 id예요. 시작하지 못했으면 없어요.
  func start() async -> Request.ID? {
    let place = draft.place.map(Components.Schemas.MapPlaceDto.init)
    var started: Request.ID?
    await errand.run(.work) {
      let form = Components.Schemas.DirectWorkFormDto(
        label: draft.label,
        body: draft.body,
        figma: draft.figma,
        place: place.map { .init(value1: $0) },
      )
      let work = try await project.client.postDirectWork(body: .json(form)).created.body.json
      draft = Draft()
      // 바로 열 요청이 목록에 있어야 해서 알림을 기다리지 않아요.
      await project.requests.refresh()
      started = work.id
    }
    return started
  }
}

extension Components.Schemas.MapPlaceDto {
  fileprivate init(_ place: MapPlace) {
    self.init(kind: .init(value1: place.kind.value1), id: place.id)
  }
}
