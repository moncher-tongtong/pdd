import PDDApi
import SwiftUI

/// 본문을 읽지 않아도 알 수 있어야 하는 것과 컨펌하기예요. 탭 배치에서는 패널이 닫혀 있어서 컨펌하기를 본문에 둬요.
struct IdeaProperties: View {
  let idea: Idea
  let window: WindowDesk
  let project: ProjectDesk
  @Environment(\.openURL) private var openURL

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 24) {
        if window.arrangement == .sidebar {
          IdeaConfirmation(idea: idea, window: window, project: project).padding(.horizontal, 8)
        }
        PropertyGroup(title: "속성") {
          PropertyLine(title: "단계", value: idea.stageLabel) {
            StatusGlyph(idea.stage.value1, label: idea.stageLabel)
          }
          PropertyLine(
            title: "올린 사람",
            value: "\(idea.author) 님이 올림",
            showsTitle: false,
          ) {
            Avatar(name: idea.author)
          }
          PropertyDate(title: "올린 날", date: Date(timeIntervalSince1970: idea.createdAt))
          if let place = idea.place?.value1 {
            PropertyLine(title: "기능 맵 위치", value: place.label) {
              window.open(place.kind.value1.key(of: place.id), on: .map)
            } icon: {
              Image(systemName: Page.map.symbol).accessibilityHidden(true)
            }
          }
          if let address = idea.figma.flatMap(URL.init(string:)) {
            PropertyLine(
              title: address.absoluteString,
              value: "Figma 화면",
              open: { openURL(address) },
              showsTitle: false,
            ) {
              Image(systemName: "rectangle.on.rectangle.angled").accessibilityHidden(true)
            }
          }
        }
        IdeaParticipants(idea: idea, desk: project.ideaDesk)
      }
      .padding(.horizontal, 8)
      .padding(.vertical, 16)
    }
  }
}
