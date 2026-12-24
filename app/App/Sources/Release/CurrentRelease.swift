import PDDApi
import SwiftUI

/// 아직 나가지 않은 배포예요. 멈췄으면 까닭을 보고 다시 해요.
struct CurrentRelease: View {
  private enum Kind {
    case retry
  }

  let release: Components.Schemas.CurrentReleaseDto
  let retryTitle: String
  let project: ProjectDesk
  @State private var errand: Errand<Kind> = .init()

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 12) {
        Text(release.name).fontWeight(.medium)
        Spacer(minLength: 0)
        if release.stuck {
          Button { Task { await retry() } } label: {
            BusyLabel(title: retryTitle, isBusy: errand.running != nil)
          }
          .buttonStyle(.touch(.prominent))
          .disabled(release.locked != nil || errand.running != nil)
        }
      }
      if release.stuck {
        RefusalLabel(reason: release.text)
        if let locked = release.locked {
          Text(locked).font(.callout).foregroundStyle(.secondary)
        }
      } else {
        BusyNote(text: release.text, since: release.since)
      }
      RefusalLabel(reason: errand.refusal)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 16)
    .padding(.vertical, 12)
  }

  private func retry() async {
    await errand.run(.retry) {
      try await project.release.replace(with: project.client.postReleaseRetry().created.body.json)
      await project.requests.refresh()
    }
  }
}
