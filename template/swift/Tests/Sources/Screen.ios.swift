import Darwin
import SwiftUI
import UIKit

/// 뷰를 창에 띄우고 사용자처럼 보이는 글자로 찾아 눌러요.
///
/// 시트나 알림이 떠 있으면 맨 앞의 것만 보고 눌러요. 찾는 것이 없거나 꺼져 있으면 5초까지 기다렸다가 테스트의 몇 번째 줄인지와
/// 보이는 글자를 적어 던져요. 창이 길어서 목록의 쉰째 줄쯤까지는 스크롤하지 않고 찾아요.
@MainActor
final class Screen {
  struct Problem: Error, CustomStringConvertible {
    let description: String
  }

  /// 띄울 기기예요. 시뮬레이터가 iPhone이어도 iPad의 모양으로 떠요. `UIDevice`가 알려 주는 것은 바뀌지 않아요.
  enum Device: CaseIterable {
    case iPhone
    case iPad
  }

  /// 링크를 눌러 열려고 한 주소예요. 브라우저로 넘어가지 않아요.
  private(set) var openedURLs: [URL] = []
  private let window: UIWindow
  /// 지금 하는 일을 시킨 테스트의 줄이에요.
  private var line = 0

  init(_ view: some View, on device: Device = .iPhone) {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    guard let scene = scenes.first else { fatalError("앱 안에서 도는 테스트가 아니에요.") }
    window = UIWindow(windowScene: scene)
    // 세로가 8192픽셀을 넘으면 지도처럼 Metal로 그리는 뷰가 앱을 꺼요. 가장 촘촘한 화면은 1pt가 3픽셀이에요.
    window.frame = CGRect(x: 0, y: 0, width: device == .iPhone ? 440 : 1024, height: 2700)
    window.traitOverrides.userInterfaceIdiom = device == .iPhone ? .phone : .pad
    window.traitOverrides.horizontalSizeClass = device == .iPhone ? .compact : .regular
    // 직접 띄운 창에는 앱이 앞에 있다는 것이 전해지지 않아요.
    window.rootViewController = UIHostingController(
      rootView: view
        .environment(\.scenePhase, .active)
        .environment(\.openURL, OpenURLAction { [weak self] url in
          self?.openedURLs.append(url)
          return .handled
        })
    )
    window.makeKeyAndVisible()
    // 그리기 전에 `hides`를 부르면 있는 글자도 없다고 해요.
    window.layoutIfNeeded()
  }

  /// 그냥 두면 어떤 창은 테스트가 끝나도 남아서 뷰의 일이 다음 테스트까지 이어져요.
  deinit {
    Task { @MainActor [window] in
      window.isHidden = true
      window.rootViewController = nil
    }
  }

  /// 맨 앞의 화면에서 지금 읽을 수 있는 글자예요.
  var texts: [String] {
    var seen = Set<String>()
    let texts = openMenu?.menu.actions.map(\.title)
      ?? items.flatMap { $0.shownTexts + [$0.typedText ?? ""] }
    return texts.filter { !$0.isEmpty && seen.insert($0).inserted }
  }

  /// 버튼, 토글, 링크, 탭, 목록의 줄, 열린 메뉴의 항목을 눌러요. 같은 글자가 여럿이면 `row`에 그 줄이나 카드, 위쪽 막대의
  /// 제목을 줘요. 그러면 줄을 옆으로 밀어야 나오는 버튼도 눌러요.
  func press(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    self.line = line
    try await act {
      if let openMenu {
        return try pick(label, from: openMenu)
      }
      if let row, let action = try swipeAction(label, in: row) {
        _ = action.actionHandler?(action)
      } else {
        try activate(find(label, in: row, of: items))
      }
    }
  }

  /// 칸에 적힌 것을 지우고 새로 적어요. `label`은 칸의 이름, 안내 글, 같은 줄에 있는 글자예요. 끝에 `\n`이 있으면 엔터를
  /// 쳐요. 날짜와 시각을 고르는 칸에는 `2027-01-10`, `09:30`, `2027-01-10 09:30`처럼 적어요.
  func type(
    _ text: String,
    into label: String,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    self.line = line
    try await act {
      let fields = items.filter(\.isField)
      let named = fields.filter { $0.isNamed(label) }
      let item = try only(label, in: row, of: named.isEmpty ? beside(label, of: fields) : named)
      guard item.isEnabled else { throw problem("꺼져 있어서 적을 수 없어요: \(label)") }
      if let picker = item.datePicker {
        try pickDate(text, in: picker)
      } else if let field = item.object as? any UIResponder & UITextInput {
        write(text, in: field)
      }
    }
  }

  /// Picker나 Menu를 열어 항목을 골라요. 길게 눌러야 열리는 메뉴도 열어요. 항목이 이미 펼쳐졌거나 다른 화면에 나오는 Picker는
  /// `press`로 눌러요.
  func choose(
    _ option: String,
    from label: String,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    self.line = line
    try await act {
      let item = try find(label, in: row, of: items)
      if !openContextMenu(of: item) {
        try activate(item)
      }
    }
    do {
      try await act {
        guard let openMenu else { throw problem("메뉴가 없어요: \(label)") }
        try pick(option, from: openMenu)
      }
    } catch {
      openMenu?.interaction.dismissMenu()
      throw error
    }
  }

  /// 목록에서 `row`를 끌어 `other`의 자리에 놓아요.
  func move(_ row: String, to other: String, line: Int = #line) async throws {
    self.line = line
    try await act {
      let rows = items.filter { $0.cell != nil }
      guard
        let cell = try find(row, of: rows).cell,
        let list = cell.superview as? UICollectionView,
        let start = list.indexPath(for: cell),
        let end = try find(other, of: rows).cell.flatMap(list.indexPath),
        let source = list.dataSource,
        source.collectionView?(list, canMoveItemAt: start) == true
      else { throw problem("옮길 수 없는 줄이에요: \(row)") }
      source.collectionView?(list, moveItemAt: start, to: end)
    }
  }

  /// 맨 앞의 화면에 이 글자가 나올 때까지 잠시 기다려요. `press`처럼 글자 전체가 같아야 해요. 칸에 적은 글과 탭의 이름은
  /// 치지 않아요.
  func shows(_ text: String, line: Int = #line) async throws {
    self.line = line
    try await retry {
      let shown = items.filter { $0.isShown(text) }
      let isShown = openMenu?.menu.actions.contains { $0.title == text } ?? !shown.isEmpty
      guard isShown else { throw problem("‘\(text)’ 글자가 보이지 않아요.") }
      guard openMenu != nil || !shown.allSatisfy(\.isTab)
      else { throw problem("‘\(text)’ 글자가 탭의 이름으로만 보여요. 그 탭의 화면에 있는 글자로 확인해요.") }
    }
  }

  /// 맨 앞의 화면에서 이 글자가 사라질 때까지 잠시 기다려요. 알림창이 떠 있으면 그 뒤의 화면도 봐요. 다른 글자의 일부로 남아 있어도
  /// 사라진 것이 아니에요.
  func hides(_ text: String, line: Int = #line) async throws {
    self.line = line
    try await retry {
      let behind = (front as? UIAlertController)?.presentingViewController?.viewIfLoaded
      let shown = openMenu?.menu.actions.map(\.title)
        ?? (items + (behind.map(items) ?? [])).flatMap(\.shownTexts)
      let place = behind == nil ? "" : "알림창이나 그 뒤에서 "
      guard !shown.contains(where: { $0.contains(text) })
      else { throw problem("\(place)‘\(text)’ 글자가 사라지지 않았어요.") }
    }
  }

  /// 내용이 하나라도 나올 때까지 잠시 기다려요. 사이드바, 막대, 위에 뜬 시트에 있는 글자는 내용이 아니에요.
  func showsContent(line: Int = #line) async throws {
    self.line = line
    try await retry {
      let choosers = choosers
      let content = window.rootViewController?.viewIfLoaded.map(items) ?? []
      let isShown = content.contains { item in
        item.tabs == nil && item.shownTexts.contains { !$0.isEmpty }
          && !choosers.contains { $0.contains(item.frame) }
      }
      guard isShown else { throw problem("고를 것만 있고 내용이 비었어요.") }
    }
  }

  /// 버튼이나 칸이 있지만 꺼져 있을 때까지 잠시 기다려요.
  func disables(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    self.line = line
    try await retry {
      guard try !find(label, in: row, of: items).isEnabled
      else { throw problem("켜져 있어요: \(label)") }
    }
  }
}

// MARK: - 찾기

extension Screen {
  /// 화면에서 읽은 것 하나예요.
  @MainActor
  private struct Item {
    let object: NSObject
    /// 이것이 든 목록의 줄이에요.
    let cell: UICollectionViewCell?
    /// 이것이 든 스크롤 뷰예요.
    let scroll: UIScrollView?

    var frame: CGRect { object.accessibilityFrame }
    var isEnabled: Bool { !object.accessibilityTraits.contains(.notEnabled) }

    var isPressable: Bool {
      !object.accessibilityTraits.isDisjoint(with: [.button, .link, .toggleButton]) || tabs != nil
    }

    /// 이것이 탭이면 그 탭들을 맡은 것이에요. iPad의 위쪽 탭은 버튼으로 읽히지 않고 컨트롤도 아니에요.
    var tabs: UITabBarController? {
      guard let view = object as? UIView else { return nil }
      let tabs = sequence(first: view as UIResponder, next: \.next)
        .lazy.compactMap { $0 as? UITabBarController }.first
      let content = tabs?.selectedViewController?.viewIfLoaded
      return content.map(view.isDescendant) == false ? tabs : nil
    }

    /// 누르면 골라지는 `List(selection:)`의 줄에 있어요.
    var isSelectable: Bool {
      guard let list = cell?.superview as? UICollectionView, let path = cell.flatMap(list.indexPath)
      else { return false }
      return list.delegate?.collectionView?(list, shouldSelectItemAt: path) == true
    }

    var isField: Bool { object is any UITextInput || datePicker != nil }

    var datePicker: UIDatePicker? {
      sequence(first: object as? UIView, next: { $0?.superview })
        .lazy.compactMap { $0 as? UIDatePicker }.first
    }

    /// 칸에 적은 글이에요. 빈 칸은 안내 글이 값으로 읽혀서 적은 글로 치지 않아요.
    var typedText: String? {
      (object as? any UIKeyInput)?.hasText == true ? object.accessibilityValue : nil
    }

    /// 여러 글자를 한 줄로 합친 것은 그 글자들을 쉼표로 이어 읽혀요.
    var shownTexts: [String] {
      let label = object.accessibilityLabel ?? ""
      let isValueShown = typedText == nil && !object.accessibilityTraits.contains(.toggleButton)
      return [label] + label.components(separatedBy: ", ")
        + [isValueShown ? object.accessibilityValue ?? "" : ""]
    }

    var isTab: Bool { tabs?.tabs.contains { $0.title == object.accessibilityLabel } == true }

    func isNamed(_ name: String) -> Bool {
      isShown(name) || placeholder == name
    }

    /// 안내 글은 칸이 비어 있을 때만 보여요.
    func isShown(_ text: String) -> Bool {
      shownTexts.contains { ", \($0), ".contains(", \(text), ") }
        || typedText == nil && placeholder == text
    }

    /// 세로로 늘어나는 칸은 글이 차면 안내 글을 알려 주지 않아서 그 글을 그린 뷰에서 읽어요.
    private var placeholder: String? {
      (object as? UITextField)?.placeholder
        ?? (object as? UITextView)?.subviews.lazy.compactMap { $0 as? UILabel }.first?.text
    }

    /// 겹쳐 있거나, 날짜와 시각처럼 한 칸을 나눈 것이에요. 한 줄로 합친 것의 자리는 정밀도가 낮아서 1pt까지는 겹친 것으로 봐요.
    func isSame(as other: Item) -> Bool {
      datePicker != nil && datePicker === other.datePicker
        || frame.insetBy(dx: -1, dy: -1).contains(other.frame)
        || other.frame.insetBy(dx: -1, dy: -1).contains(frame)
    }

  }

  private var front: UIViewController? {
    var front = window.rootViewController
    while let next = front?.presentedViewController {
      front = next
    }
    return front
  }

  private var items: [Item] {
    front?.viewIfLoaded.map(items) ?? []
  }

  private func items(in view: UIView) -> [Item] {
    var items = [Item]()
    func read(_ object: NSObject, in cell: UICollectionViewCell?, _ scroll: UIScrollView?) {
      let view = object as? UIView
      if object.accessibilityElementsHidden || view?.isHidden == true || view?.alpha == 0 {
        return
      }
      let cell = view as? UICollectionViewCell ?? cell
      let scroll = view as? UIScrollView ?? scroll
      var children = object.accessibilityElements ?? []
      if object.isAccessibilityElement {
        items.append(Item(object: object, cell: cell, scroll: scroll))
        // 누를 수 있는 줄은 하나로 합쳐져 읽혀요. 그 안의 버튼은 여기에만 있어요.
        children = object.automationElements ?? []
      } else if children.isEmpty {
        children = view?.subviews ?? []
      }
      // 찾는 칸은 목록을 끌어내리기 전까지 접혀 있어서 따로 읽어요.
      if let search = (view as? UINavigationBar)?.topItem?.searchController {
        children.append(search.searchBar.searchTextField)
      }
      let first = items.count
      for case let child as NSObject in children {
        read(child, in: cell, scroll)
      }
      // iPad의 위쪽 막대는 뷰가 뜬 뒤에 나온 단추를 알려 주지 않아서 그린 뷰에서 읽어요.
      if let bar = view as? UINavigationBar, bar.accessibilityElements?.isEmpty == false {
        let known = items[first...]
        items += bar.subviews.flatMap(self.items)
          .filter { one in !known.contains { $0.isSame(as: one) } }
      }
    }
    read(view, in: nil, nil)
    return items
  }

  /// 볼 것을 고르는 막대와 사이드바의 자리예요.
  private var choosers: [CGRect] {
    /// 칸 사이의 손잡이도 글자를 알려 줘요. 너비가 44pt이고 칸의 끝에 걸쳐 있어요.
    func sidebars(in controller: UIViewController) -> [CGRect] {
      let split = (controller as? UISplitViewController).flatMap { $0.isCollapsed ? nil : $0 }
      let columns = [UISplitViewController.Column.primary, .supplementary]
        .compactMap { split?.viewController(for: $0)?.viewIfLoaded }
      return columns.map { $0.convert($0.bounds, to: nil).insetBy(dx: -24, dy: 0) }
        + controller.children.flatMap(sidebars)
    }
    /// 아래 도구 막대는 따로 그린 뷰라 타입으로 찾을 수 없어요. 화면이 그 막대를 피하려고 비워 둔 자리로 찾아요.
    func toolbars(in controller: UIViewController) -> [CGRect] {
      let navigation = controller as? UINavigationController
      let shown = navigation?.isToolbarHidden == false ? navigation?.topViewController : nil
      let place = shown?.viewIfLoaded.map { view in
        let frame = view.convert(view.bounds, to: nil)
        return frame.divided(atDistance: view.safeAreaInsets.bottom, from: .maxYEdge).slice
      }
      return [place].compactMap(\.self) + controller.children.flatMap(toolbars)
    }
    guard let root = window.rootViewController else { return [] }
    return places(of: UINavigationBar.self, in: window) + places(of: UITabBar.self, in: window)
      + sidebars(in: root) + toolbars(in: root)
  }

  private func places(of type: UIView.Type, in view: UIView) -> [CGRect] {
    if view.isKind(of: type) {
      [view.convert(view.bounds, to: nil)]
    } else {
      view.subviews.flatMap { places(of: type, in: $0) }
    }
  }

  private func find(
    _ name: String,
    in row: String? = nil,
    of candidates: [Item],
  ) throws -> Item {
    let named = candidates.filter { $0.isNamed(name) }
    let buttons = named.filter(\.isPressable)
    // 줄에 든 단추가 있으면 줄이 아니라 그 단추예요.
    let rows = named
      .filter { one in one.isSelectable && !buttons.contains { $0.cell === one.cell } }
    return try only(name, in: row, of: buttons.isEmpty ? named : buttons + rows)
  }

  /// 찾은 것이 여럿이면 `row`의 줄이나 카드에 있는 것이에요. 그래도 하나가 아니면 던져요.
  private func only(_ name: String, in row: String?, of candidates: [Item]) throws -> Item {
    var found = candidates
    if let row {
      found = try beside(row, of: found)
    }
    // 줄 하나는 줄과 그 안의 글자로 두 번 읽혀요. 탭 막대도 같은 자리에 같은 버튼을 두 번 그려요. 겹치면 이름이 꼭 맞는
    // 것을 골라요. 그러지 않으면 줄 안의 버튼 대신 같은 글자가 든 줄을 눌러요.
    var places = [Item]()
    for item in found.filter({ $0.object.accessibilityLabel == name }) + found
      where !places.contains(where: { $0.isSame(as: item) })
    {
      places.append(item)
    }
    guard let place = places.first
    else { throw problem(row.map { "'\($0)' 줄에 없어요: \(name)" } ?? "화면에 없어요: \(name)") }
    guard places.count == 1
    else { throw problem("\(places.count)곳에 있어요. `in`에 그 줄이나 카드, 막대의 제목을 줘요: \(name)") }
    return place
  }

  /// `row`와 같은 줄에 있는 것이에요. 그런 것이 없으면 같은 카드나, `row`가 제목인 위쪽 막대에 있는 것이에요.
  private func beside(_ row: String, of candidates: [Item]) throws -> [Item] {
    let items = items
    let named = items.filter { $0.isNamed(row) }
    guard !named.isEmpty else { throw problem("화면에 없어요: \(row)") }
    let inRows = candidates.filter { one in
      one.cell != nil && named.contains { $0.cell === one.cell }
    }
    guard inRows.isEmpty else { return inRows }
    let loose = candidates.filter { $0.cell == nil }
    let bars = places(of: UINavigationBar.self, in: window)
    return named.filter { $0.cell == nil }.flatMap { title in
      // iPad에서는 막대의 제목이 단추보다 아래에 있어요. 탭은 그 단추와 나란히 있어요.
      if let bar = bars.first(where: { $0.contains(title.frame) }) {
        return loose.filter { $0.tabs == nil && bar.contains($0.frame) }
      }
      return Card(title: title.frame, screen: items.map(\.frame)).indices(in: loose.map(\.frame))
        .map { loose[$0] }
    }
  }

  /// 줄을 옆으로 밀면 나오는 버튼이에요. `onDelete`의 버튼은 줄의 비공개 목록에만 있어요.
  private func swipeAction(_ name: String, in row: String) throws -> UIAccessibilityCustomAction? {
    let items = try beside(row, of: items)
    guard !items.contains(where: { $0.isNamed(name) }) else { return nil }
    guard Set(items.compactMap(\.cell)).count < 2
    else { throw problem("같은 글자의 줄이 여럿이에요: \(row)") }
    let hidden = Selector(("_privateAccessibilityCustomActions"))
    let actions = items.flatMap { item in
      let own = item.cell?.responds(to: hidden) == true
        ? item.cell?.perform(hidden)?.takeUnretainedValue() as? [UIAccessibilityCustomAction]
        : nil
      return (item.object.accessibilityCustomActions ?? []) + (own ?? [])
    }
    return actions.first { $0.name == name }
  }

  private func problem(_ reason: String) -> Problem {
    let texts = texts.joined(separator: " | ")
    return Problem(description: "\(line)번째 줄: \(reason) 지금 보이는 글자: \(texts)")
  }
}

// MARK: - 누르기

extension Screen {
  private typealias OpenMenu = (interaction: UIContextMenuInteraction, menu: UIMenu)

  private func activate(_ item: Item) throws {
    let name = item.object.accessibilityLabel ?? ""
    guard item.isEnabled else { throw problem("꺼져 있어서 누를 수 없어요: \(name)") }
    if item.object.accessibilityActivate() {
      return
    }
    // 탭, 막대의 버튼, 뒤로 가기, Stepper는 UIKit이 그려서 그 자리의 컨트롤을 바로 눌러요.
    let control = views(at: item).lazy.compactMap { $0 as? UIControl }.first
    if let stepper = control as? UIStepper {
      let isMinus = item.object === stepper.accessibilityElements?.first as? NSObject
      return isMinus ? stepper.accessibilityDecrement() : stepper.accessibilityIncrement()
    }
    if let control, control.isEnabled {
      return control.performPrimaryAction()
    }
    if let tabs = item.tabs, let tab = tabs.tabs.first(where: { $0.title == name }) {
      let previous = tabs.selectedTab
      tabs.selectedTab = tab
      tabs.delegate?.tabBarController?(tabs, didSelectTab: tab, previousTab: previous)
      return
    }
    // `List(selection:)`의 줄이에요.
    guard
      let cell = item.cell,
      let list = cell.superview as? UICollectionView,
      let path = list.indexPath(for: cell),
      list.delegate?.collectionView?(list, shouldSelectItemAt: path) == true
    else { throw problem("누를 수 있는 것이 아니에요: \(name)") }
    if list.isEditing, list.indexPathsForSelectedItems?.contains(path) == true {
      list.deselectItem(at: path, animated: false)
      list.delegate?.collectionView?(list, didDeselectItemAt: path)
      return
    }
    list.selectItem(at: path, animated: false, scrollPosition: [])
    list.delegate?.collectionView?(list, didSelectItemAt: path)
  }

  /// 손가락이 닿는 뷰부터 그것을 감싼 뷰까지 차례로예요. 스크롤해야 닿으면 먼저 스크롤해요.
  private func views(at item: Item) -> [UIView] {
    item.scroll.map { $0.scrollRectToVisible($0.convert(item.frame, from: nil), animated: false) }
    window.layoutIfNeeded()
    let touched = item.object as? UIView
      ?? window.hitTest(item.object.accessibilityActivationPoint, with: nil)
    return Array(sequence(first: touched, next: { $0?.superview }).compactMap(\.self))
  }

  /// 메뉴는 열려 있는 동안만 무엇이 들었는지 알려 줘요.
  private var openMenu: OpenMenu? {
    var open: OpenMenu?
    func look(in view: UIView) {
      for case let interaction as UIContextMenuInteraction in view.interactions {
        interaction.updateVisibleMenu {
          open = (interaction, $0)
          return $0
        }
      }
      view.subviews.forEach(look)
    }
    look(in: window)
    return open
  }

  private func pick(_ option: String, from open: OpenMenu) throws {
    guard let action = open.menu.actions.first(where: { $0.title == option })
    else { throw problem("메뉴에 없어요: \(option)") }
    guard !action.attributes.contains(.disabled)
    else { throw problem("꺼져 있어서 고를 수 없어요: \(option)") }
    open.interaction.dismissMenu()
    action.performWithSender(nil, target: nil)
  }

  /// `contextMenu`가 있으면 열어요. 길게 누르지 않고 여는 공개된 방법이 없어서 비공개 함수를 불러요.
  private func openContextMenu(of item: Item) -> Bool {
    let views = views(at: item)
    guard !views.contains(where: { $0 is UIControl }) else { return false }
    let present = Selector(("_presentMenuAtLocation:"))
    typealias Present = @convention(c) (NSObject, Selector, CGPoint) -> Void
    for view in views {
      let point = view.convert(item.object.accessibilityActivationPoint, from: nil)
      for case let interaction as UIContextMenuInteraction in view.interactions
        where interaction.responds(to: present)
      {
        let method = unsafeBitCast(interaction.method(for: present), to: Present.self)
        method(interaction, present, point)
        if openMenu != nil {
          return true
        }
      }
    }
    return false
  }
}

// MARK: - 적기

extension Screen {
  private func write(_ text: String, in field: any UIResponder & UITextInput) {
    field.becomeFirstResponder()
    let start = field.beginningOfDocument
    let end = field.endOfDocument
    field.selectedTextRange = field.textRange(from: start, to: end)
    guard let field = field as? UITextField, text.hasSuffix("\n")
    else { return field.insertText(text) }
    field.insertText(String(text.dropLast()))
    _ = field.delegate?.textFieldShouldReturn?(field)
    field.sendActions(for: .editingDidEndOnExit)
  }

  /// 적지 않은 날짜나 시각은 그대로 둬요.
  private func pickDate(_ text: String, in picker: UIDatePicker) throws {
    let day = Date.ISO8601FormatStyle(timeZone: picker.timeZone ?? .current).year().month().day()
    let whole = day.time(includingFractionalSeconds: false)
    let now = picker.date.formatted(whole).split(separator: "T")
    let date = text.count == 5 ? now[0] : text.prefix(10)
    let time = text.contains(":") ? text.suffix(5) + ":00" : now[1]
    guard let picked = try? whole.parse("\(date)T\(time)")
    else { throw problem("날짜는 `2027-01-10`, 시각은 `09:30`처럼 적어요: \(text)") }
    picker.date = picked
    picker.sendActions(for: .valueChanged)
  }
}

// MARK: - 기다리기

extension Screen {
  /// 화면이 뜨거나 닫히거나 넘어가는 중이에요. 이때 누르면 UIKit이 다음 화면을 띄우지 않기도 해요.
  private var isMoving: Bool {
    func isMoving(_ controller: UIViewController) -> Bool {
      controller.transitionCoordinator != nil || controller.isBeingPresented
        || controller.isBeingDismissed || controller.children.contains(where: isMoving)
        || controller.presentedViewController.map(isMoving) ?? false
    }
    return window.rootViewController.map(isMoving) ?? false
  }

  /// 되는 대로 한 번 하고 그 때문에 화면이 바뀌면 다 바뀔 때까지 기다려요.
  private func act(_ attempt: () throws -> Void) async throws {
    try await retry(attempt)
    // 두 번 봐야 시트가 닫힌 뒤에 잇따라 뜨는 시트도 놓치지 않아요.
    for _ in 0..<2 {
      try await Task.sleep(for: .milliseconds(20))
      try await retry {}
    }
  }

  /// 될 때까지 되풀이하고 시간이 다 되면 마지막 까닭을 던져요.
  private func retry(_ attempt: () throws -> Void) async throws {
    try await Self.reader.value
    let deadline = ContinuousClock.now + .seconds(5)
    while true {
      do {
        guard UIApplication.shared.applicationState != .background
        else { throw problem("다른 앱이 시뮬레이터의 앞에 있어서 화면을 읽을 수 없어요.") }
        guard !isMoving else { throw problem("화면이 아직 바뀌고 있어요.") }
        return try attempt()
      } catch where ContinuousClock.now < deadline {
        try await Task.sleep(for: .milliseconds(20))
      }
    }
  }

  /// SwiftUI는 VoiceOver 같은 도구가 켜져 있어야 화면의 글자를 알려 줘요. 그래서 시뮬레이터의 자동화 설정을 잠깐 켰다가, 이
  /// 앱이 읽을 준비를 마치면 되돌려요. 공개된 API가 없어서 시스템 함수를 찾아 불러요.
  private static let reader = Task { @MainActor in
    let unreadable = Problem(description: "이 시뮬레이터에서는 화면의 글자를 읽을 수 없어요.")
    let label = UILabel()
    label.text = "가"
    guard label.accessibilityLabel == nil else { return }
    let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW)
    guard let symbol = dlsym(library, "_AXSSetAutomationEnabled")
    else { throw unreadable }
    let setAutomation = unsafeBitCast(symbol, to: (@convention(c) (Int32) -> Void).self)
    setAutomation(1)
    defer { setAutomation(0) }
    for _ in 0..<500 where label.accessibilityLabel == nil {
      try await Task.sleep(for: .milliseconds(20))
    }
    guard label.accessibilityLabel != nil else { throw unreadable }
  }
}

extension UIMenu {
  /// 하위 메뉴에 든 것까지 편 항목이에요.
  fileprivate var actions: [UIAction] {
    children.flatMap { ($0 as? UIMenu)?.actions ?? [$0 as? UIAction].compactMap(\.self) }
  }
}
