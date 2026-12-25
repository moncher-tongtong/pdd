import PDDApi
import SwiftUI

/// 합친 기능이 App Store와 서버에 나가기까지예요. 심사하는 버전과 기다리는 기능, 나간 버전을 보여 줘요.
struct ReleaseScreen: View {
  let window: WindowDesk
  let project: ProjectDesk

  /// 합쳤지만 아직 배포를 누르지 않은 기능이에요.
  private var ready: [Request] {
    (project.requests.value ?? []).flatMap(\.requests).filter { $0.action(.release) != nil }
  }

  var body: some View {
    Group {
      if let release = project.release.value {
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 28) { sections(of: release) }
            .readingColumn()
        }
      } else {
        FeedNotice(problem: project.release.problem)
      }
    }
    .navigationTitle(Page.release.title)
    .toolbar {
      ToolbarItem {
        Button("배포 설정", systemImage: Page.settings.symbol, action: openSettings)
      }
    }
  }

  @ContentBuilder
  private func sections(of release: Release) -> some View {
    if let blocked = release.blocked {
      SettingsCard {
        SettingsRow(title: "아직 배포할 수 없어요", guide: blocked) {
          Button("배포 설정", action: openSettings)
        }
      }
    }
    if release.current != nil || release.server != nil {
      ReleaseSection(title: "진행 중인 배포") {
        if let current = release.current?.value1 {
          CurrentRelease(release: current, retryTitle: "다시 제출", project: project)
          features(current.features)
        }
        if let server = release.server?.value1 {
          CurrentRelease(release: server, retryTitle: "다시 배포", project: project)
          features(server.features)
        }
      }
    }
    queue(of: release)
    let ready = ready
    if !ready.isEmpty {
      ReleaseSection(title: "아직 배포하지 않은 기능", note: "하나를 배포하면 main에 그보다 먼저 합친 기능도 함께 배포돼요.") {
        ForEach(ready) { request in
          ReleaseRow(
            label: request.label,
            action: .release,
            blocked: request.action(.release)?.blocked,
            // 모두 같은 까닭으로 막혔으면 위에 한 번만 적어요.
            showsBlocked: release.blocked == nil,
            desk: project.requestDesk.build(of: request.id),
          ) { open(request.id) }
        }
      }
    } else if release.current == nil, release.server == nil, release.queue.isEmpty {
      ContentUnavailableView(
        "배포할 기능이 없어요",
        systemImage: Page.release.symbol,
        description: Text("PRD를 구현해서 main에 합치면 여기에서 배포할 수 있어요."),
      )
    }
    ForEach(release.past, id: \.at) { past in
      ReleaseSection(
        title: past.name,
        note: Date(timeIntervalSince1970: past.at).formatted(date: .long, time: .shortened),
      ) { features(past.features) }
    }
    if let store = release.store?.value1 {
      StoreState(store: store)
    }
  }

  @ContentBuilder
  private func queue(of release: Release) -> some View {
    if !release.queue.isEmpty {
      ReleaseSection(title: "다음 배포", note: release.queueNote) {
        ForEach(release.queue, id: \.requestId) { feature in
          ReleaseRow(
            label: feature.label,
            action: .withdraw,
            blocked: feature.locked,
            desk: project.requestDesk.build(of: feature.requestId),
          ) { open(feature.requestId) }
        }
      }
    }
  }

  private func features(_ features: [Components.Schemas.ReleasedFeatureDto]) -> some View {
    ForEach(features, id: \.requestId) { feature in
      ReleaseLine(label: feature.label) { open(feature.requestId) } tail: {
        if feature.carried {
          Text("함께 배포").font(.callout).foregroundStyle(.secondary)
            .help("배포를 누르지 않았지만 main에 먼저 합쳐서 이 배포에 포함됐어요")
        }
      }
    }
  }

  private func open(_ request: Request.ID) {
    window.open(request, on: .requests, in: project.live.project)
  }

  private func openSettings() {
    window.open(SettingsSection.release.id, on: .settings, in: project.live.project)
  }
}
