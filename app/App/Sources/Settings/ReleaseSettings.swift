import PDDApi
import SwiftUI

typealias ReleaseSetting = Components.Schemas.ReleaseSettingDto

/// App Store Connect와 앱의 서버를 배포할 Fly.io를 잇고, 어느 앱으로 무엇을 적어 배포할지 정해요.
struct ReleaseSettings: View {
  let project: ProjectDesk
  @State private var feed: Feed<ReleaseSetting>
  @State private var isConnecting = false
  @State private var isHosting = false

  init(project: ProjectDesk) {
    self.project = project
    let client = project.client
    _feed = State(initialValue: Feed([.team, .release]) {
      try await client.getReleaseSetting().ok.body.json
    })
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      if let setting = feed.value {
        if let locked = setting.locked {
          Label(locked, systemImage: "lock").foregroundStyle(.secondary)
        }
        SettingsCard {
          SettingsRow(
            title: "App Store Connect 키",
            guide: setting.key ?? "앱을 업로드해서 심사에 제출하고 심사 상태를 확인해요.",
          ) {
            Button(setting.key == nil ? "연결하기" : "바꾸기") { isConnecting = true }
          }
          SettingsRow(
            title: "앱의 서버를 배포할 Fly.io",
            guide: setting.server ?? setting.org ?? "앱이 쓰는 서버를 앱보다 먼저 배포해요.",
          ) {
            Button(setting.org == nil ? "연결하기" : "바꾸기") { isHosting = true }
          }
        }
        .disabled(setting.locked != nil)
        RefusalLabel(reason: setting.problem)
        if setting.key != nil {
          StoreAppForm(setting: setting, feed: feed, client: project.client)
            .disabled(setting.locked != nil || setting.problem != nil)
        }
      } else {
        FeedNotice(problem: feed.problem).frame(minHeight: 160)
      }
    }
    .task { await feed.follow(project.live) }
    .sheet(isPresented: $isConnecting) { StoreKeyForm(feed: feed, client: project.client) }
    .sheet(isPresented: $isHosting) { HostKeyForm(feed: feed, client: project.client) }
  }
}
