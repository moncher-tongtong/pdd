import PDDApi
import SwiftUI

/// PRD를 읽지 않아도 알 수 있어야 하는 것과, 그것을 바꾸는 일을 모아 둬요.
struct RequestProperties: View {
  let request: Request
  let window: WindowDesk
  let project: ProjectDesk
  @Environment(\.openURL) private var openURL

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        if window.arrangement == .sidebar {
          BuildActions(
            request: request,
            place: .properties,
            toaster: window.toaster,
            desk: project.requestDesk.build(of: request.id),
          )
          .padding(.horizontal, 8)
        }
        VStack(alignment: .leading, spacing: 24) {
          PropertyGroup(title: "속성") {
            PropertyLine(title: "단계", value: request.phaseLabel) {
              StatusGlyph(request.phase.value1, label: request.phaseLabel)
            }
            PropertyLine(
              title: "시작한 사람",
              value: "\(request.author) 님이 시작",
              showsTitle: false,
            ) {
              Avatar(name: request.author)
            }
            PropertyDate(
              title: "시작한 날",
              date: Date(timeIntervalSince1970: request.createdAt),
            )
            if let place = request.place?.value1 {
              PropertyLine(title: "기능 맵 위치", value: place.label) {
                window.open(place.kind.value1.key(of: place.id), on: .map)
              } icon: {
                Image(systemName: Page.map.symbol).accessibilityHidden(true)
              }
            }
            if let figma = request.figma.flatMap(URL.init(string:)) {
              PropertyLine(
                title: figma.absoluteString,
                value: "Figma 화면",
                open: { openURL(figma) },
                showsTitle: false,
              ) {
                Image(systemName: "rectangle.on.rectangle.angled").accessibilityHidden(true)
              }
            }
            if !request.direct {
              PropertyLine(title: "이 PRD가 나온 아이디어", value: "아이디어 보기") {
                window.open(request.id, on: .ideas)
              } icon: {
                Image(systemName: Page.ideas.symbol).accessibilityHidden(true)
              }
            }
            DeployToggle(request: request, project: project)
          }
          RequestParticipants(request: request, window: window, project: project)
          PropertyGroup(title: "처음 적은 내용") {
            Text(request.idea)
              .foregroundStyle(.secondary)
              .lineSpacing(3)
              .textSelection(.enabled)
              .padding(.horizontal, 8)
          }
          RemoveRequest(request: request, desk: project.requestDesk)
        }
      }
      .padding(.horizontal, 8)
      .padding(.vertical, 16)
    }
    .modifier(RemovalDialog(
      request: request,
      window: window,
      project: project,
      isInProperties: true,
    ))
  }
}
