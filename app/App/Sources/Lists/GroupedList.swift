import SwiftUI

/// 묶음별로 나눈 목록이에요. 마우스로 가리키거나 J와 K, 화살표로 옮긴 줄을 Return으로 열어요.
struct GroupedList<Item: Identifiable, Row: View, Actions: View>: View {
  /// `LazyVStack`은 다른 묶음으로 옮긴 줄을 `id`가 같으면 옛 모습 그대로 둬서, 묶음까지 합쳐 구분해요.
  private struct Place: Hashable {
    let group: ListGroup<Item>.ID
    let item: Item.ID
  }

  let groups: [ListGroup<Item>]
  /// 마지막으로 연 것이에요. 거기부터 이어서 봐요.
  let last: Item.ID?
  let open: (Item) -> Void
  @ContentBuilder let row: (Item) -> Row
  /// 줄을 열지 않고 하는 일이에요.
  @ContentBuilder let actions: (Item) -> Actions
  @State private var highlighted: Item.ID?
  /// 여기서 열었거나, 연 뒤에 목록을 옮겨 본 것이에요. 연 화면에서 돌아오거나 탭을 옮겨도 다시 찾아가지 않아야 보던 자리가 남아요.
  @State private var placed: Item.ID?
  /// 키로 옮긴 때의 마우스 자리예요. 목록이 밀려 다른 줄이 마우스 밑에 와도 가리킨 것으로 보지 않아요.
  @State private var parked: CGPoint?

  init(
    _ groups: [ListGroup<Item>],
    last: Item.ID?,
    open: @escaping (Item) -> Void,
    @ContentBuilder row: @escaping (Item) -> Row,
    @ContentBuilder actions: @escaping (Item) -> Actions,
  ) {
    self.groups = groups
    self.last = last
    self.open = open
    self.row = row
    self.actions = actions
    _highlighted = State(initialValue: last)
  }

  var body: some View {
    ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(spacing: 0, pinnedViews: .sectionHeaders) {
          ForEach(groups) { group in
            Section {
              ForEach(group.items) { item in
                Button { enter(item) } label: { row(item) }
                  .buttonStyle(.listRow(isHighlighted: item.id == highlighted))
                  .onHover { isInside in hover(item.id, isInside) }
                  .rowActions { actions(item) }
                  .id(Place(group: group.id, item: item.id))
              }
            } header: {
              GroupHeader(title: group.title, count: group.items.count)
            }
          }
        }
        .padding(.bottom, 24)
      }
      .swipesRows()
      .onAppear {
        guard placed != last else { return }
        highlighted = last
        proxy.scrollTo(place(of: last), anchor: .center)
      }
      .onScrollPhaseChange { _, phase in
        if phase == .interacting {
          placed = last
        }
      }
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

  private func place(of id: Item.ID?) -> Place? {
    groups.lazy.flatMap { group in
      group.items.lazy.map { Place(group: group.id, item: $0.id) }
    }
    .first { $0.item == id }
  }

  private func enter(_ item: Item) {
    placed = item.id
    highlighted = item.id
    open(item)
  }

  private func hover(_ id: Item.ID, _ isInside: Bool) {
    guard isInside, parked == nil || Pointer.location != parked else { return }
    parked = nil
    highlighted = id
  }

  private func move(by offset: Int, _ proxy: ScrollViewProxy) -> Bool {
    let items = groups.flatMap(\.items)
    let next = items.firstIndex { $0.id == highlighted }.map { $0 + offset } ?? 0
    if items.indices.contains(next) {
      parked = Pointer.location
      placed = last
      highlighted = items[next].id
      proxy.scrollTo(place(of: highlighted))
    }
    return true
  }

  private func openHighlighted() -> Bool {
    guard let item = groups.flatMap(\.items).first(where: { $0.id == highlighted }) else {
      return false
    }
    enter(item)
    return true
  }
}
