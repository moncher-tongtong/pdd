import AppKit
import SwiftUI

/// 묶음별로 나눈 목록이에요. 마우스로 가리키거나 J와 K, 화살표로 옮긴 줄을 Return으로 열어요.
struct GroupedList<Item: Identifiable, Row: View>: View {
  let groups: [ListGroup<Item>]
  let open: (Item) -> Void
  @ContentBuilder let row: (Item) -> Row
  @State private var highlighted: Item.ID?
  /// 키로 옮긴 때의 마우스 자리예요. 목록이 밀려 다른 줄이 마우스 밑에 와도 가리킨 것으로 보지 않아요.
  @State private var parked: NSPoint?

  /// `last`는 마지막으로 연 것이에요. 거기부터 이어서 봐요.
  init(
    _ groups: [ListGroup<Item>],
    last: Item.ID?,
    open: @escaping (Item) -> Void,
    @ContentBuilder row: @escaping (Item) -> Row,
  ) {
    self.groups = groups
    self.open = open
    self.row = row
    _highlighted = State(initialValue: last)
  }

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(spacing: 0, pinnedViews: .sectionHeaders) {
          ForEach(groups) { group in
            Section {
              ForEach(group.items) { item in
                Button { open(item) } label: { row(item) }
                  .buttonStyle(.listRow(isHighlighted: item.id == highlighted))
                  .onHover { isInside in hover(item.id, isInside) }
              }
            } header: {
              GroupHeader(title: group.title, count: group.items.count)
            }
          }
        }
        .padding(.bottom, 24)
      }
      .onAppear { proxy.scrollTo(highlighted, anchor: .center) }
      .onKey { key in
        switch key {
        case "j",
             .downArrow: move(by: 1, proxy)
        case "k",
             .upArrow: move(by: -1, proxy)
        case .return: openHighlighted()
        default: false
        }
      }
    }
  }

  private func hover(_ id: Item.ID, _ isInside: Bool) {
    guard isInside, NSEvent.mouseLocation != parked else { return }
    parked = nil
    highlighted = id
  }

  private func move(by offset: Int, _ proxy: ScrollViewProxy) -> Bool {
    let items = groups.flatMap(\.items)
    let next = items.firstIndex { $0.id == highlighted }.map { $0 + offset } ?? 0
    if items.indices.contains(next) {
      parked = NSEvent.mouseLocation
      highlighted = items[next].id
      proxy.scrollTo(items[next].id)
    }
    return true
  }

  private func openHighlighted() -> Bool {
    guard let item = groups.flatMap(\.items).first(where: { $0.id == highlighted }) else {
      return false
    }
    open(item)
    return true
  }
}
