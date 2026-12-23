import PDDApi
import SwiftUI

/// PRD를 읽지 않아도 알 수 있어야 하는 것과, 그것을 바꾸는 일을 모아 둬요.
struct RequestProperties: View {
  let request: Request
  let workspace: Workspace
  @Environment(\.openURL) private var openURL

  private var startedAt: String {
    Date(timeIntervalSince1970: request.createdAt)
      .formatted(.dateTime.year().month().day().hour().minute())
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        BuildActions(request: request, workspace: workspace, place: .properties)
          .padding(.horizontal, 8)
        VStack(alignment: .leading, spacing: 24) {
          PropertyGroup(title: "속성") {
            PropertyLine(title: "단계", value: request.phase.value1.label) {
              StatusGlyph(request.phase.value1)
            }
            PropertyLine(title: "시작한 사람", value: "\(request.author) 님이 시작") {
              Avatar(name: request.author)
            }
            PropertyLine(title: "시작한 때", value: startedAt) {
              Image(systemName: "calendar").accessibilityHidden(true)
            }
            if let place = request.place?.value1 {
              PropertyLine(title: "붙은 자리", value: place.label) {
                workspace.open(place.id, on: .map)
              } icon: {
                Image(systemName: Page.map.symbol).accessibilityHidden(true)
              }
            }
            if let figma = request.figma.flatMap(URL.init(string:)) {
              PropertyLine(title: figma.absoluteString, value: "Figma 화면") { openURL(figma)
              } icon: {
                Image(systemName: "rectangle.on.rectangle.angled").accessibilityHidden(true)
              }
            }
            if !request.direct {
              PropertyLine(title: "이 PRD가 나온 아이디어", value: "아이디어 보기") {
                workspace.open(request.id, on: .ideas)
              } icon: {
                Image(systemName: Page.ideas.symbol).accessibilityHidden(true)
              }
            }
            DeployToggle(request: request, workspace: workspace)
          }
          RequestParticipants(request: request, workspace: workspace)
          PropertyGroup(title: "처음 적은 것") {
            Text(request.idea)
              .foregroundStyle(.secondary)
              .lineSpacing(3)
              .textSelection(.enabled)
              .padding(.horizontal, 8)
          }
          RemoveRequest(request: request, workspace: workspace)
        }
      }
      .padding(.horizontal, 8)
      .padding(.vertical, 16)
    }
  }
}
