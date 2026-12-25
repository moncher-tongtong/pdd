import PDDApi
import SwiftUI

/// 맵을 어디까지 펼칠지 고르고, 맵에 대해 알릴 것을 봐요. 좁으면 범례부터 거두고 알릴 것은 개수만 남겨요.
struct MapTools: View {
  let desk: MapDesk

  var body: some View {
    HStack(spacing: 8) {
      LevelPicker(desk: desk).layoutPriority(1)
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 8) {
          notes(isBrief: false)
          LinkLegend(sorts: [.flow, .data]).fixedSize().padding(.leading, 8)
        }
        HStack(spacing: 8) { notes(isBrief: false) }
        HStack(spacing: 8) { notes(isBrief: true) }
      }
      .frame(maxWidth: .infinity, alignment: .trailing)
    }
    .padding(.horizontal, 20)
    .frame(minHeight: 40)
    .overlay(alignment: .bottom) { Theme.hairline.frame(height: 1) }
  }

  @ContentBuilder
  private func notes(isBrief: Bool) -> some View {
    MapNote(problems: desk.feed.value?.problems ?? [], isBrief: isBrief)
    MapNote(
      title: "플래그 서비스에만 있는 플래그",
      detail: "플래그 서비스에는 있지만 코드에서 쓰지 않는 플래그예요.",
      lines: desk.flags.value?.stale ?? [],
      symbol: "switch.2",
      color: Theme.secondary,
      isBrief: isBrief,
    )
  }
}
