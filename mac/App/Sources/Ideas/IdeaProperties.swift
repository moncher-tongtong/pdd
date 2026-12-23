import PDDApi
import SwiftUI

/// 본문을 읽지 않아도 알 수 있어야 하는 것과 컨펌하기예요.
struct IdeaProperties: View {
  let idea: Idea
  let workspace: Workspace
  @Environment(\.openURL) private var openURL

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 22) {
        IdeaConfirmation(idea: idea, workspace: workspace).padding(.horizontal, 8)
        VStack(alignment: .leading, spacing: 2) {
          PropertyLine(title: "단계", value: idea.stage.value1.label) {
            StatusGlyph(idea.stage.value1)
          }
          PropertyLine(title: "올린 사람", value: idea.author) { Avatar(name: idea.author) }
          if let place = idea.place?.value1 {
            PropertyLine(title: "기능 맵에서 보기", value: place.label) {
              workspace.open(place.id, on: .map)
            } icon: {
              Image(systemName: Page.map.symbol).accessibilityHidden(true)
            }
          }
          if let address = idea.figma.flatMap(URL.init(string:)) {
            PropertyLine(title: "브라우저에서 보기", value: "Figma") { openURL(address) } icon: {
              Image(systemName: "link").accessibilityHidden(true)
            }
          }
          PropertyLine(
            title: "올린 때",
            value: Date(timeIntervalSince1970: idea.createdAt)
              .formatted(.dateTime.month().day().hour().minute()),
          ) {
            Image(systemName: "calendar").accessibilityHidden(true)
          }
        }
        IdeaParticipants(idea: idea, desk: workspace.ideaDesk)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 10)
      .padding(.vertical, 16)
    }
  }
}
