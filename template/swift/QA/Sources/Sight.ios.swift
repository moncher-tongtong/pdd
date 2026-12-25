import CoreGraphics
import XCTest

/// 화면에서 한 번에 읽은 것이에요. 시트, 알림창, 메뉴가 뒤를 만지지 못하게 막으면 그 뒤에 있는 것은 Xcode가 알려 주지 않아요.
@MainActor
struct Sight {
  /// 찾는 것이 없는 까닭이에요. 조금 뒤에 다시 보면 있을 수 있어요.
  struct Miss: Error {
    let reason: String
  }

  /// 창 위에 차례로 쌓인 층과 거기서 차지한 자리예요. 시트는 띄운 화면보다 위층이에요.
  struct Area: Equatable {
    let frame: CGRect
    let layer: Int
  }

  /// 창에서 이것까지 내려오며 지난 것이에요.
  fileprivate struct Path {
    let layer: Int
    var row: CGRect?
    var bar: CGRect?
    var isInTabs = false
    var scrolls: [CGRect] = []
    var isInside = false
  }

  /// 화면에 있는 것 하나예요.
  struct Item {
    let type: XCUIElement.ElementType
    let label: String
    let identifier: String
    let value: String?
    let placeholder: String?
    let isEnabled: Bool
    let isSelected: Bool
    let frame: CGRect
    let layer: Int
    /// 이것이 든 목록의 줄이에요.
    let row: CGRect?
    /// 이것이 든 위아래의 막대예요.
    let bar: CGRect?
    /// 화면을 고르는 막대의 탭이에요.
    let isTab: Bool
    /// 이것이 든 스크롤 뷰예요. 안쪽 것부터예요.
    let scrolls: [CGRect]
    /// 이름이 있는 다른 것의 안에 그려진 그림이에요. `plus` 같은 심벌의 이름이라 사용자가 읽는 글자가 아니에요.
    let isDecoration: Bool

    @MainActor
    fileprivate init(_ node: any XCUIElementSnapshot, at path: Path) {
      type = node.elementType
      label = node.label
      identifier = node.identifier
      // 지도의 값은 화면에 보이지 않는 수백 자의 JSON이에요.
      value = node.elementType == .map ? nil : node.value as? String
      placeholder = node.placeholderValue
      isEnabled = node.isEnabled
      isSelected = node.isSelected
      frame = node.frame
      layer = path.layer
      row = path.row
      bar = path.bar
      isTab = path.isInTabs && node.elementType == .button
      scrolls = path.scrolls
      isDecoration = node.elementType == .image && path.isInside
    }

    /// 찾을 이름도 손댈 것도 없어요.
    var isBlank: Bool {
      !isField && !isToggle && identifier.isEmpty && placeholder == nil
        && shownTexts.allSatisfy(\.isEmpty)
    }

    var isField: Bool {
      [.textField, .secureTextField, .textView, .searchField, .datePicker].contains(type)
    }

    var isToggle: Bool { type == .switch || type == .toggle }

    /// 토글은 켜져 있고 탭이나 나란히 놓고 고르는 단추는 골라져 있어요.
    var isOn: Bool { isToggle ? value == "1" : isSelected }

    var isPressable: Bool {
      [.button, .link, .switch, .toggle, .menuItem, .tab, .segmentedControl].contains(type)
    }

    /// 여러 글자를 한 줄로 합친 것은 그 글자들을 쉼표로 이어 읽혀요.
    var shownTexts: [String] {
      let isValueShown = !isField && !isToggle
      return [label] + label.components(separatedBy: ", ") + [isValueShown ? value ?? "" : ""]
    }

    func isNamed(_ name: String) -> Bool {
      shownTexts.contains { ", \($0), ".contains(", \(name), ") }
        || placeholder == name || identifier == name
    }

    /// 이 이름이 안내 글인데, 적은 글이 있어서 보이지 않아요.
    func isWrittenOver(_ name: String) -> Bool {
      placeholder == name && value?.isEmpty == false && value != name && identifier != name
    }

    /// 겹쳐 있어요. 줄 하나는 줄과 그 안의 글자로 두 번 읽혀요.
    func isSame(as other: Item) -> Bool {
      frame.insetBy(dx: -1, dy: -1).contains(other.frame)
        || other.frame.insetBy(dx: -1, dy: -1).contains(frame)
    }
  }

  private(set) var items: [Item] = []
  /// 막대, 키보드, 위층의 시트처럼 그 층부터 아래에 있는 것을 가리는 자리예요.
  private(set) var covers: [Area] = []
  private var scrolls: [Area] = []
  /// 목록이나 웹 화면에 붙인 `accessibilityIdentifier`예요. 이런 것은 `items`에 넣지 않아요.
  private var scrollNames: Set<String> = []
  /// Apple이 지도에 적은 지명이에요. 누를 수는 있지만 앱의 글자가 아니에요. 앱이 꽂은 핀은 따로 한 번 더 읽혀서 `items`에 있어요.
  private var landmarks: [Item] = []
  let screen: CGRect
  private(set) var hasKeyboard = false
  /// 위에 뜬 창 때문에 앱의 화면이 읽히지 않아요. 알림창이 닫히는 동안에는 아무것도 읽히지 않아요.
  private(set) var isCovered = false
  /// 앱의 화면을 가린 것이 시트예요.
  private(set) var isSheet = false

  init(_ app: any XCUIElementSnapshot) {
    screen = app.frame
    for (layer, node) in app.children.flatMap(\.children).enumerated() {
      // 시트는 뒤에 화면보다 넓은 어둠을 깔아요.
      isSheet = isSheet || node.children.contains { $0.frame.width > screen.width }
      covers += node.children.map(\.frame)
        .filter { layer > 0 && $0.width > screen.width * 0.8 && !$0.contains(screen) }
        .map { Area(frame: $0, layer: layer - 1) }
      // 닫히는 시트는 화면 아래로 내려간 채로 읽혀요.
      for part in node.children where part.frame.minY < screen.maxY {
        read(part, at: Path(layer: layer))
      }
    }
    // 앱의 화면은 화면만 한 뷰가 네 겹 넘게 이어져요. 위에 뜬 창은 달력을 빼면 그 전에 작아지거나 끊겨요.
    var whole = app.children
    for _ in 1...3 {
      whole = whole.filter { $0.frame == screen }.flatMap(\.children)
    }
    isCovered = hasPopover || !whole.contains { $0.frame == screen }
  }

  /// 달력이나 말풍선이 떠 있어요. 반만 올라온 시트는 같은 이름을 화면보다 넓게 깔아요.
  var hasPopover: Bool {
    items.contains { $0.identifier == "PopoverDismissRegion" && $0.frame == screen }
  }

  var texts: [String] {
    var seen = Set<String>()
    return items.filter { !$0.isDecoration }
      .flatMap { [$0.label, $0.isToggle ? "" : $0.value ?? $0.placeholder ?? ""] }
      .filter { !$0.isEmpty && seen.insert($0).inserted }
  }

  /// 이 글자가 다른 글자의 일부로라도 있거나 이 `accessibilityIdentifier`가 있어요. 가려진 것도 쳐요.
  func has(_ text: String) -> Bool {
    texts.contains { $0.contains(text) } || items.contains { $0.identifier == text }
      || scrollNames.contains(text)
  }

  private mutating func read(_ node: any XCUIElementSnapshot, at path: Path) {
    let type = node.elementType
    let frame = node.frame
    if ["inputView", "SystemInputAssistantView"].contains(node.identifier) {
      hasKeyboard = hasKeyboard || frame.minY < screen.maxY
      covers.append(Area(frame: frame, layer: .max))
      return
    }
    guard ![.keyboard, .scrollBar, .statusBar].contains(type) else { return }
    guard node.identifier != "VKPointFeature" else {
      landmarks.append(Item(node, at: path))
      return
    }
    // 단추를 아래에 띄우는 툴바는 화면 전체만 해서 막대가 아니에요.
    let isBar = [.navigationBar, .tabBar].contains(type) || type == .toolbar && frame.height < 120
    let isScroll = [.scrollView, .collectionView, .table, .webView].contains(type)
    let isContainer = isBar || isScroll
      || [.window, .toolbar, .alert, .sheet, .layoutArea].contains(type)
    if !isContainer {
      let item = Item(node, at: path)
      if !item.isBlank {
        items.append(item)
      }
    }
    var inner = path
    inner.isInside = path.isInside || !isContainer && !node.label.isEmpty
    if type == .cell {
      inner.row = frame
    }
    if isBar {
      inner.bar = frame
      inner.isInTabs = type == .tabBar
      covers.append(Area(frame: frame, layer: path.layer))
    }
    if isScroll {
      inner.scrolls.insert(frame, at: 0)
      scrollNames.insert(node.identifier)
      scrolls.append(Area(frame: frame, layer: path.layer))
    }
    let hasScrollBar = isScroll || [.textField, .textView].contains(type)
    for child in node.children where !(hasScrollBar && child.isScrollBar) {
      read(child, at: inner)
    }
  }
}

extension XCUIElementSnapshot {
  fileprivate var isScrollBar: Bool {
    elementType == .other && (value as? String)?.hasSuffix("%") == true
  }
}

// MARK: - 가려진 것 가리기

extension Sight {
  /// 반 넘게 보이거나, 화면보다 길면 글 몇 줄이 보여요.
  func isVisible(_ item: Item) -> Bool {
    let seen = item.frame.intersection(room(for: item))
    guard !seen.isNull else { return false }
    return seen.width >= item.frame.width / 2
      && (seen.height >= item.frame.height / 2 || seen.height >= 100)
  }

  /// `items`에서 보이는 것만 골라요. 하나도 없으면 던져요.
  func visible(_ items: [Item], _ name: String) throws -> [Item] {
    let visible = items.filter(isVisible)
    guard !visible.isEmpty else {
      throw Miss(reason: "‘\(name)’ 글자가 가려졌거나 화면 밖에 있어요. 내려야 보이면 `scroll(to:)`를 먼저 불러요.")
    }
    return visible
  }

  /// 이것이 보일 수 있는 곳이에요. 가린 곳과 스크롤 뷰 밖을 빼요.
  func room(for item: Item) -> CGRect {
    let area = item.scrolls.last ?? screen
    let open = cut(area, around: item.scrolls.last ?? item.frame, by: covers(over: item))
    return item.scrolls.reduce(open) { $0.intersection($1) }
  }

  /// 이것이 든 가장 바깥 스크롤 뷰에서 손가락을 댈 곳이에요. 스크롤해도 제자리에 떠 있는 단추가 있으면 그 위나 아래만이에요.
  func list(around item: Item) -> CGRect? {
    guard let list = item.scrolls.last else { return nil }
    let floating = items
      .filter { $0.layer == item.layer && $0.bar == nil && !$0.scrolls.contains(list) }
      .map { $0.scrolls.last ?? $0.frame }
      .filter { $0.height < list.height / 2 }
    let open = cut(list, around: list, by: covers(over: item))
    let clear = cut(open, around: open, by: floating)
    return clear.height < 100 ? open : clear
  }

  /// 가장 크게 보이는 스크롤 뷰에서 가리지 않은 곳이에요.
  var list: CGRect? {
    scrolls.map { scroll in
      let covers = covers.filter { scroll.layer <= $0.layer }.map(\.frame)
      return cut(scroll.frame, around: scroll.frame, by: covers)
    }
    .max { $0.height < $1.height }
  }

  private func covers(over item: Item) -> [CGRect] {
    covers.filter { item.layer <= $0.layer && $0.frame != item.bar }.map(\.frame)
  }

  /// `area`에서 `covers`가 가린 위나 아래를 잘라 내요. `center`의 가운데보다 위에 있는 것은 위를, 아래에 있는 것은 아래를 가려요.
  private func cut(_ area: CGRect, around center: CGRect, by covers: [CGRect]) -> CGRect {
    let middle = center.intersection(screen).midY
    return covers.reduce(area.intersection(screen)) { open, cover in
      guard cover.intersects(open) else { return open }
      let isAbove = cover.midY < middle
      let top = isAbove ? min(cover.maxY, open.maxY) : open.minY
      let bottom = isAbove ? open.maxY : max(cover.minY, open.minY)
      return CGRect(x: open.minX, y: top, width: open.width, height: bottom - top)
    }
  }
}

// MARK: - 찾기

extension Sight {
  /// 같은 이름이 여럿이면 누를 수 있는 것을 먼저 골라요. `isPicture`면 탭이나 화면의 제목과 이름이 같은 지도처럼, 막대 밖의 누를 수 없는 것을 먼저 골라요.
  func find(_ name: String, in row: String?, isPicture: Bool = false) throws -> Item {
    var named = items.filter { $0.isNamed(name) && !$0.isDecoration }
    if named.isEmpty {
      named = landmarks.filter { $0.isNamed(name) }
    }
    let first = named.filter { isPicture ? !$0.isPressable && $0.bar == nil : $0.isPressable }
    return try only(name, in: row, of: first.isEmpty ? named : first)
  }

  /// 적을 칸이에요. 칸의 이름이나 안내 글이 아니면 같은 줄에 있는 글자로 찾아요.
  func field(_ name: String, in row: String?) throws -> Item {
    let fields = items.filter(\.isField)
    let named = fields.filter { $0.isNamed(name) }
    return try only(name, in: row, of: named.isEmpty ? beside(name, of: fields) : named)
  }

  /// 이 이름으로 누를 자리예요. 줄에는 다른 단추도 들어 있어서 줄의 가운데가 아니라 그 글자를 눌러요.
  func point(of item: Item, named name: String) -> CGPoint {
    let inside = items.filter { $0.isSame(as: item) && item.frame.contains($0.frame.center) }
    // 토글은 글자까지 한 줄이 토글로 읽히지만 손잡이를 눌러야 바뀌어요.
    if item.isToggle {
      return (inside.filter { $0.type == item.type }
        .min { $0.frame.width < $1.frame.width } ?? item)
        .frame.center
    }
    // 칸은 이름까지 한 줄이 칸으로 읽히지만 이름을 누르면 적을 수 없어요.
    let text = item.isField ? nil : inside.first { $0.type == .staticText && $0.label == name }
    return (text ?? item).frame.center
  }

  /// 이 이름인 것 가운데 보이는 것이에요. 카드 하나가 통째로 단추이면 카드가 걸쳐 있어도 그 안의 글자가 보이면 돼요. `row`에 딸린
  /// 다른 단추는 이름을 모두 적어야 찾아요.
  func seen(_ name: String, in row: String?) throws -> [Item] {
    let others = (row.map(buttons(outside:)) ?? []).filter { $0.label != name }
    let named = items.filter { one in
      one.isNamed(name) && !one.isDecoration && !others.contains { one.isSame(as: $0) }
    }
    let found = Result { try only(name, in: row, of: named.filter(\.isPressable)) }
      .flatMapError { _ in Result { try only(name, in: row, of: named) } }
    if case .failure = found, let row, let other = others.first(where: { $0.isNamed(name) }) {
      throw Miss(
        reason: "'\(row)' 단추에 없어요: \(name). ‘\(other.label)’ 단추에 있어요. 그것이 ‘\(row)’에 딸린 단추이면 `shows(\"\(other.label)\", in: \"\(row)\")`로 써요."
      )
    }
    let item = try found.get()
    return try visible(named.filter { $0.isSame(as: item) }, name)
  }

  /// 누를 수 있거나, 고른 줄이 있는 목록의 줄이에요. `List(selection:)`의 줄은 골라야 고른 것으로 읽혀요.
  func isChoice(_ item: Item) -> Bool {
    item.isPressable || items.contains {
      $0.isSelected && !$0.isPressable && $0.scrolls.first == item.scrolls.first
    }
  }

  /// 찾지 못한 까닭에 덧붙일 말이에요. 목록은 보이는 줄만 읽혀요.
  func hint(for name: String) -> String {
    let scroll = scrolls.isEmpty ? "" : " 내려야 나오면 `scroll(to:)`를 먼저 불러요."
    return landmarks.contains { $0.isNamed(name) }
      ? " Apple이 지도에 적은 지명은 앱의 글자가 아니에요."
      : scroll
  }

  /// 찾은 것이 여럿이면 `row`의 줄이나 카드에 있는 것이에요. 그래도 하나가 아니면 던져요.
  private func only(_ name: String, in row: String?, of candidates: [Item]) throws -> Item {
    var found = candidates
    if let row {
      found = try beside(row, of: found)
    }
    var places = [Item]()
    for item in found.filter({ $0.label == name }) + found
      where !places.contains(where: { $0.isSame(as: item) })
    {
      places.append(item)
    }
    guard let place = places.first else {
      let inRow = row.map { "'\($0)' 줄에 없어요: \(name)." }
      throw Miss(reason: inRow ?? "화면에 없어요: \(name).\(hint(for: name))")
    }
    guard places.count == 1 else {
      throw Miss(reason: "\(places.count)곳에 있어요. `in`에 그 줄이나 카드, 막대의 제목을 줘요: \(name).")
    }
    return place
  }

  /// `row`와 같은 줄에 있는 것이에요. 그런 것이 없으면 `row`가 제목인 막대나, 같은 카드에 있는 것이에요.
  private func beside(_ row: String, of candidates: [Item]) throws -> [Item] {
    let named = items.filter { $0.isNamed(row) }
    guard !named.isEmpty else { throw Miss(reason: "화면에 없어요: \(row).\(hint(for: row))") }
    let rows = Set(named.compactMap(\.row).map(\.minY))
    let inRows = candidates.filter { $0.row.map { rows.contains($0.minY) } == true }
    guard inRows.isEmpty else { return inRows }
    let bars = named.compactMap(\.bar)
    let inBars = candidates.filter { $0.bar.map(bars.contains) == true }
    guard inBars.isEmpty else { return inBars }
    let loose = candidates.filter { $0.row == nil && $0.bar == nil }
    let titles = named.filter { $0.row == nil }
    let level = loose.filter { one in
      titles.contains { abs($0.frame.midY - one.frame.midY) < $0.frame.height / 2 }
    }
    guard level.isEmpty else { return level }
    return titles.flatMap { title in
      Card(title: title.frame, screen: items.map(\.frame)).indices(in: loose.map(\.frame))
        .map { loose[$0] }
    }
  }

  /// `row`가 통째로 단추인 카드이면 그 밖에 있는, 글자 여럿이 한 이름으로 읽히는 단추들이에요. 옆 카드인지 그 카드에 붙은 단추인지
  /// 자리로는 알 수 없어요.
  private func buttons(outside row: String) -> [Item] {
    let buttons = items.filter { $0.isPressable && $0.bar == nil }
    let cards = buttons.filter { $0.isNamed(row) }
    guard !cards.isEmpty else { return [] }
    return buttons.filter { one in
      one.label.contains(", ") && !cards.contains { one.isSame(as: $0) }
    }
  }
}

extension CGRect {
  var center: CGPoint { CGPoint(x: midX, y: midY) }
}
