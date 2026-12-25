import AppKit
import SwiftUI

/// 뷰를 창에 띄우고 사용자가 보는 글자로 찾아 눌러요.
///
/// VoiceOver가 읽는 트리를 앱 안에서 읽어서 화면이 잠겨 있거나 앱이 뒤에 있어도 돼요. 시트, 알림, 팝오버가 떠 있으면 맨 앞의
/// 것만 보고 눌러요. 찾는 것이 없거나 꺼져 있으면 5초까지 기다렸다가 테스트의 몇 번째 줄인지와 보이는 글자를 적어 던져요. 창이
/// 길어서 웬만한 것은 스크롤하지 않고 찾아요.
@MainActor
final class Screen {
  struct Problem: Error, CustomStringConvertible {
    let description: String
  }

  /// 띄울 기기예요.
  enum Device: CaseIterable {
    case mac
  }

  /// 링크를 눌러 열려고 한 주소예요. 브라우저는 뜨지 않아요.
  private(set) var openedURLs: [URL] = []
  private let window: NSWindow
  /// 지금 하는 일을 시킨 테스트의 줄이에요.
  private var line = 0

  init(_ view: some View, on _: Device = .mac, size: CGSize = CGSize(width: 1000, height: 3000)) {
    NSWindow.crashOnExceptions()
    // SwiftUI는 손쉬운 사용이 앱에 무언가를 물은 뒤에만 트리를 만들어요. 제 앱에 묻는 데에는 권한이 필요 없어요.
    var role: CFTypeRef?
    AXUIElementCopyAttributeValue(
      AXUIElementCreateApplication(getpid()),
      kAXRoleAttribute as CFString,
      &role,
    )
    window = TallWindow(
      contentRect: CGRect(origin: .zero, size: size),
      styleMask: [.titled, .resizable],
      backing: .buffered,
      defer: false,
    )
    window.isReleasedWhenClosed = false
    window.contentView = NSHostingView(
      rootView: view
        .environment(\.scenePhase, .active)
        .environment(\.openURL, OpenURLAction { [weak self] url in
          self?.openedURLs.append(url)
          return .handled
        })
        // 크기를 정하지 않으면 창이 내용만큼 줄어들어 도구 막대의 단추가 숨어요.
        .frame(width: size.width, height: size.height)
    )
    window.orderBack(nil)
    // 그리기 전에 `hides`를 부르면 있는 글자도 없다고 해요.
    window.layoutIfNeeded()
  }

  /// 창을 닫기만 하면 뷰가 남아서 그 `.task`가 다음 테스트까지 돌아요.
  isolated deinit {
    for layer in layers {
      layer.contentView = nil
    }
    window.close()
  }

  /// 지금 읽을 수 있는 글자예요. 맨 앞에 뜬 것부터 뒤로 가요.
  var texts: [String] {
    layers.reversed().flatMap(elements).flatMap(\.texts)
  }

  /// 단추, 토글, 링크, 탭, 사이드바의 줄, 접히는 줄, `accessibilityActions`를 눌러요.
  ///
  /// 이름이 같은 것이 여럿이면 `row`에 그 줄이나 카드의 제목을 줘요. 그러면 줄을 옆으로 밀어야 나오는 단추도 눌러요. 이미 고른
  /// 줄을 누르면 아무 일도 없어요. 글 사이에 든 링크는 누르지 못해요.
  func press(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    self.line = line
    let element = try await find("단추가", label, in: row) { all in
      let rows = all.filter {
        $0.isNamed(label) && $0.row?.isPressable == true
          || row != nil && $0.isEnabled && $0.row?.swipeAction(label) != nil
      }
      // 줄에 든 단추가 있으면 줄이 아니라 그 단추를 눌러요.
      return rows.reduce(into: all.filter { $0.isButton(label) }) { found, one in
        if !found.contains(where: { $0.row == one.row }) {
          found.append(one)
        }
      }
    }
    guard element.press(label) else {
      throw problem("‘\(label)’에는 누르면 할 일이 없어요. `Button`으로 만들었는지 봐요.")
    }
    await settle()
  }

  /// 입력 칸에 적힌 것을 지우고 새로 적어요. 끝에 `\n`을 붙이면 `onSubmit`까지 불러요. 날짜와 시각을 고르는 칸에는
  /// `2027-01-10`, `09:30`, `2027-01-10 09:30`처럼 적어요.
  func type(
    _ text: String,
    into label: String,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    self.line = line
    let element = try await find("입력 칸이", label, in: row) {
      $0.filter { $0.isNamed(label) && $0.isField }
    }
    if let picker = element.datePicker {
      try pickDate(text, in: picker)
    } else if let editor = await wait({ element.editor }) {
      let isEntered = editor.isFieldEditor && text.hasSuffix("\n")
      editor.selectAll(nil)
      editor.insertText(
        isEntered ? String(text.dropLast()) : text,
        replacementRange: editor.selectedRange(),
      )
      if isEntered {
        editor.insertNewline(nil)
      }
      editor.window?.makeFirstResponder(nil)
    } else {
      throw problem("‘\(label)’ 칸에 글을 적을 수 없어요.")
    }
    await settle()
  }

  /// `Picker`나 `Menu`에서 하나를 골라요. `label`이 그냥 글자이면 그 자리의 컨텍스트 메뉴에서 골라요.
  func choose(
    _ option: String,
    from label: String,
    in row: String? = nil,
    line: Int = #line,
  ) async throws {
    self.line = line
    let element = try await find("메뉴가", label, in: row) { all in
      let named = all.filter { $0.isNamed(label) }
      let pickers = named.filter(\.isPicker)
      return pickers.isEmpty ? named.filter { $0.contextMenu != nil } : pickers
    }
    if let menu = await menu(of: element) {
      // SwiftUI는 메뉴를 열 때 항목을 만들고 그 단추를 다시 그릴 때 채워요.
      menu.delegate?.menuWillOpen?(menu)
      (element.node as? NSCell)?.controlView?.invalidateIntrinsicContentSize()
      await settle()
      let item = await wait { menu.allItems.first { $0.title == option && $0.isEnabled } }
      guard let item, let owner = item.menu else {
        throw problem("‘\(label)’ 메뉴에서 고를 수 있는 것에 ‘\(option)’ 항목이 없어요: \(menu.choices)")
      }
      owner.performActionForItem(at: owner.index(of: item))
      menu.delegate?.menuDidClose?(menu)
    } else if let choice = element.children.first(where: { $0.isButton(option) }) {
      _ = choice.press(option)
    } else {
      throw problem("‘\(label)’ 메뉴에 ‘\(option)’ 항목이 없어요: \(element.children.flatMap(\.texts))")
    }
    await settle()
  }

  private func menu(of element: Element) async -> NSMenu? {
    guard element.isMenuMadeOnPress else { return element.menu }
    let catcher = await wait { MenuCatcher.current == nil ? MenuCatcher() : nil }
    _ = element.node.accessibilityPerformPress?()
    return await wait { catcher?.menu }
  }

  /// 목록에서 `row`를 끌어 `other`의 자리에 놓아요.
  func move(_ row: String, to other: String, line: Int = #line) async throws {
    self.line = line
    let source = try await find("줄이", row) { $0.filter { $0.isNamed(row) && $0.row != nil } }
    let target = try await find("줄이", other) { $0.filter { $0.isNamed(other) && $0.row != nil } }
    guard let from = source.row, let to = target.row, from.drop(at: to) else {
      throw problem("‘\(row)’ 줄을 끌어 ‘\(other)’ 자리에 놓을 수 없어요.")
    }
    await settle()
  }

  /// 맨 앞에 뜬 것에 이 글자가 나올 때까지 잠시 기다려요. `press`처럼 글자 전체가 같아야 해요. 입력 칸에 적은 글과 위쪽
  /// 막대에 있는 탭의 이름은 치지 않아요.
  func shows(_ text: String, line: Int = #line) async throws {
    self.line = line
    var isTab = false
    let isShown = await wait {
      let shown = self.front.filter { $0.shownTexts.includes(text) }
      isTab = !shown.isEmpty && shown.allSatisfy(\.isTab)
      return shown.isEmpty || isTab ? nil : true
    }
    guard isShown != nil else {
      let reason = isTab
        ? "탭의 이름으로만 보여요. 그 탭의 화면에 있는 글자로 확인해요."
        : "보이지 않아요."
      throw problem("‘\(text)’ 글자가 \(reason)")
    }
  }

  /// 맨 앞에 뜬 것에서 이 글자가 사라질 때까지 잠시 기다려요. 알림창이 떠 있으면 그 뒤도 봐요. 다른 글자의 일부로 남아 있어도 사라진 것이
  /// 아니에요.
  func hides(_ text: String, line: Int = #line) async throws {
    self.line = line
    let isGone = await wait {
      let shown = self.layers.suffix(self.hasAlert ? 2 : 1).flatMap(self.elements)
      return shown.contains { $0.shownTexts.contains { $0.contains(text) } } ? nil : true
    }
    let place = hasAlert ? "알림창이나 그 뒤에서 " : ""
    guard isGone != nil else { throw problem("\(place)‘\(text)’ 글자가 사라지지 않았어요.") }
  }

  /// 내용이 하나라도 나올 때까지 잠시 기다려요. 사이드바, 도구 막대, 위에 뜬 시트에 있는 글자는 내용이 아니에요.
  func showsContent(line: Int = #line) async throws {
    self.line = line
    let hasContent = await wait { () -> Bool? in
      guard let content = self.window.contentView else { return nil }
      let sidebars = Self.sidebars(in: content)
        .map { self.window.convertToScreen($0.convert($0.bounds, to: nil)) }
      let isShown = self.elements(under: content, in: self.window).contains { one in
        !one.texts.isEmpty && !sidebars.contains { $0.contains(one.frame) }
      }
      return isShown ? true : nil
    }
    guard hasContent != nil else { throw problem("고를 것만 있고 내용이 비었어요.") }
  }

  /// 단추나 입력 칸이 있지만 꺼져 있을 때까지 잠시 기다려요.
  func disables(_ label: String, in row: String? = nil, line: Int = #line) async throws {
    self.line = line
    _ = try await find("단추나 칸이", label, in: row, isEnabled: false) {
      $0.filter { $0.isButton(label) || $0.isNamed(label) && ($0.isField || $0.isPicker) }
    }
  }

  /// 적지 않은 날짜나 시각은 그대로 둬요.
  private func pickDate(_ text: String, in picker: NSDatePicker) throws {
    let day = Date.ISO8601FormatStyle(timeZone: picker.timeZone ?? .current).year().month().day()
    let whole = day.time(includingFractionalSeconds: false)
    let now = picker.dateValue.formatted(whole).split(separator: "T")
    let date = text.count == 5 ? now[0] : text.prefix(10)
    let time = text.contains(":") ? text.suffix(5) + ":00" : now[1]
    guard let picked = try? whole.parse("\(date)T\(time)")
    else { throw problem("날짜는 `2027-01-10`, 시각은 `09:30`처럼 적어요: \(text)") }
    picker.dateValue = picked
    picker.sendAction(picker.action, to: picker.target)
  }

  /// 창과 그 위에 뜬 시트, 알림, 팝오버예요. 마지막이 맨 앞이에요.
  private var layers: [NSWindow] {
    Array(sequence(first: window) { window in
      window.attachedSheet ?? window.childWindows?.last { $0.accessibilityRole() == .popover }
    })
  }

  private var hasAlert: Bool { layers.last?.className == "_NSAlertPanel" }

  private static func sidebars(in view: NSView) -> [NSView] {
    let split = (view as? NSSplitView)?.delegate as? NSSplitViewController
    let items = split?.splitViewItems.filter { $0.behavior == .sidebar } ?? []
    return items.map(\.viewController.view) + view.subviews.flatMap(sidebars)
  }

  private var front: [Element] {
    elements(in: layers.last ?? window)
  }

  private func elements(in window: NSWindow) -> [Element] {
    elements(under: window, in: window)
  }

  private func elements(under root: AnyObject, in window: NSWindow) -> [Element] {
    var found = [Element]()
    func visit(_ node: AnyObject, _ row: Row?) {
      if let table = node as? NSOutlineView {
        for index in 0..<table.numberOfRows {
          for column in 0..<table.numberOfColumns {
            if let cell = table.view(atColumn: column, row: index, makeIfNecessary: true) {
              visit(cell, Row(table: table, index: index))
            }
          }
        }
        return
      }
      let element = Element(node: node, window: window, row: row)
      // 막 만들어져 자리를 잡지 않은 것은 아직 눌러도 듣지 않아요.
      if !element.frame.isEmpty {
        found.append(element)
      }
      for child in element.children where !(child.node is NSWindow) {
        visit(child.node, row)
      }
    }
    visit(root, nil)
    return found
  }

  /// 알맞은 것이 하나만 남고 켜지거나 꺼질 때까지 기다려요. `kind`는 까닭에 적을 이름이에요.
  private func find(
    _ kind: String,
    _ label: String,
    in row: String? = nil,
    isEnabled: Bool = true,
    _ candidates: ([Element]) -> [Element],
  ) async throws -> Element {
    // 목록은 처음 뜰 때 줄을 한 번 더 만들어요. 바로 찾으면 곧 버려질 것을 눌러요.
    await settle()
    var reason = ""
    let found = await wait { () -> Element? in
      let all = self.front
      var fitting = candidates(all)
      if let row {
        fitting = Self.narrow(fitting, to: row, in: all)
      }
      reason =
        switch fitting.count {
        case 0: "없어요."
        case 1: isEnabled ? "꺼져 있어요." : "켜져 있어요."
        default: "\(fitting.count)개예요. `in`에 그 줄이나 카드의 제목을 줘요."
        }
      return fitting.count == 1 && fitting[0].isEnabled == isEnabled ? fitting[0] : nil
    }
    guard let found else {
      throw problem("\(row.map { "‘\($0)’ 줄에 " } ?? "")이름이 ‘\(label)’인 \(kind) \(reason)")
    }
    return found
  }

  private func problem(_ reason: String) -> Problem {
    let place = layers.count > 1 ? "맨 앞에 뜬 시트나 알림에" : "지금"
    let texts = front.flatMap(\.texts).joined(separator: " | ")
    return Problem(description: "\(line)번째 줄: \(reason) \(place) 보이는 글자: \(texts)")
  }

  /// `label`과 같은 줄에 있는 것이에요. 그런 것이 없으면 같은 카드에 있는 것이에요.
  private static func narrow(
    _ fitting: [Element],
    to label: String,
    in all: [Element],
  ) -> [Element] {
    let named = all.filter { $0.isNamed(label) }
    let inRows = fitting.filter { one in one.row != nil && named.contains { $0.row == one.row } }
    guard inRows.isEmpty else { return inRows }
    let loose = fitting.filter { $0.row == nil }
    let picked = named.filter { $0.row == nil }.flatMap {
      Card(title: $0.place, screen: all.map(\.place)).indices(in: loose.map(\.place))
    }
    return Set(picked).map { loose[$0] }
  }

  /// 방금 한 일이 화면에 다 나타날 때까지 기다려요.
  private func settle() async {
    var last: [String]?
    _ = await wait {
      let now = self.front.map { "\($0.texts)\($0.isEnabled)" }
      defer { last = now }
      return last == now ? true : nil
    }
  }

  private func wait<Value>(_ look: () -> Value?) async -> Value? {
    let deadline = ContinuousClock.now + .seconds(5)
    while true {
      if let value = look() {
        return value
      }
      guard ContinuousClock.now < deadline else { return nil }
      try? await Task.sleep(for: .milliseconds(20))
    }
  }
}

/// Mac의 화면이 작아도 정한 크기 그대로 떠요. macOS가 창을 줄이면 목록의 윗줄이 창 밖으로 나가요.
private final class TallWindow: NSWindow {
  override func constrainFrameRect(_ frameRect: CGRect, to _: NSScreen?) -> CGRect {
    frameRect
  }
}

extension NSWindow {
  /// 창을 띄우기 전에 불러요. AppKit이 뷰에서 난 예외를 삼키면 테스트가 끝나지 않아요. 앱을 꺼야 까닭이 남아요.
  static func crashOnExceptions() {
    UserDefaults.standard.register(defaults: ["NSApplicationCrashOnExceptions": true])
  }
}

/// 화면에 보이는 것 하나예요. SwiftUI와 AppKit의 여러 타입이 섞여 있어서 `AnyObject`로 물어요.
@MainActor
private struct Element {
  let node: AnyObject
  /// 시트에 든 것은 손쉬운 사용에 물으면 시트가 아니라 그 아래의 창을 알려 줘요.
  let window: NSWindow
  /// 목록에 들어 있으면 그 줄이에요.
  let row: Row?

  private var role: NSAccessibility.Role? {
    node.accessibilityRole?()
  }

  private var label: String? {
    text(#selector(NSView.accessibilityLabel))
  }

  private var value: String? {
    text(#selector(NSView.accessibilityValue))
  }

  /// macOS 27은 `NSAttributedString`으로 주기도 해요. `String`을 주는 함수로 부르면 앱이 꺼져요.
  private func text(_ name: Selector) -> String? {
    guard node.responds?(to: name) == true else { return nil }
    let text = node.perform?(name)?.takeUnretainedValue()
    return text as? String ?? (text as? NSAttributedString)?.string
  }

  /// `TabView`의 위쪽 막대에 있는 탭이에요.
  var isTab: Bool {
    let parent = node.accessibilityParent?().map {
      Element(node: $0 as AnyObject, window: window, row: nil)
    }
    return role == .radioButton && parent?.label == "Navigation Tab Bar"
  }

  private var placeholder: String? {
    isField ? text(#selector(NSView.accessibilityPlaceholderValue)) : nil
  }

  /// 입력 칸에 적은 글을 뺀 글자예요. 안내 글은 칸이 비어 있을 때만 보여요. 그림만 보이는 `Menu`의 이름은 제목에만 있어요.
  var shownTexts: [String] {
    let label = label ?? ""
    let isWritten = isField && value?.isEmpty == false
    return [
      label.isEmpty ? text(#selector(NSView.accessibilityTitle)) : label,
      isWritten ? nil : placeholder ?? value,
    ].compactMap(\.self).filter { !$0.isEmpty }
  }

  var texts: [String] {
    shownTexts + [isField ? value : nil].compactMap(\.self).filter { !$0.isEmpty }
  }

  var children: [Element] {
    (node.accessibilityChildren?() ?? []).map {
      Element(node: $0 as AnyObject, window: window, row: row)
    }
  }

  func isNamed(_ label: String) -> Bool {
    let title = node.accessibilityTitleUIElement?().map {
      Element(node: $0 as AnyObject, window: window, row: nil)
    }
    return (shownTexts + [placeholder ?? ""] + (title?.shownTexts ?? [])).includes(label)
  }

  var isEnabled: Bool {
    (node as? NSTextView)?.isEditable ?? node.isAccessibilityEnabled?() ?? false
  }

  var isField: Bool {
    [.textField, .textArea, .comboBox].contains(role) || datePicker != nil
  }

  var isPicker: Bool {
    [.popUpButton, .menuButton, .radioGroup].contains(role)
  }

  func isButton(_ label: String) -> Bool {
    if action(label) != nil {
      return true
    }
    guard isNamed(label), let role else { return false }
    // `NavigationLink`는 역할이 없어요. 고를 수 있는 줄에 들어 있으면 누르지 않고 줄을 골라요.
    return [.button, .checkBox, .radioButton, .link, .disclosureTriangle].contains(role)
      || role == .unknown && row?.isSelectable != true
  }

  private func action(_ label: String) -> (() -> Bool)? {
    node.accessibilityCustomActions?()?.first { $0.name == label }?.handler
  }

  /// 누르면 할 일이 없으면 `false`예요.
  func press(_ label: String) -> Bool {
    if let action = action(label) {
      return action()
    }
    if isButton(label) {
      // AppKit이 그린 스위치, 탭, 도구 막대의 단추는 눌려도 `false`를 돌려줘요.
      return node.accessibilityPerformPress?() == true || "\(type(of: node))" != "AccessibilityNode"
    }
    if let action = row?.swipeAction(label) {
      return action()
    }
    row?.press()
    return true
  }

  var datePicker: NSDatePicker? {
    (node as? NSDatePickerCell)?.controlView as? NSDatePicker
  }

  /// 칸에 커서를 두고 그 칸에 글을 적을 것을 돌려줘요.
  var editor: NSTextView? {
    let field = (node as? NSCell)?.controlView as? NSTextField
    let view = field ?? node as? NSTextView
    view?.window?.makeFirstResponder(view)
    return field?.currentEditor() as? NSTextView ?? view as? NSTextView
  }

  /// macOS 27의 `Picker`와 `Menu`는 `NSPopUpButton`이 아니에요.
  var isMenuMadeOnPress: Bool {
    [.popUpButton, .menuButton].contains(role) && !(node is NSCell)
  }

  var menu: NSMenu? {
    isPicker ? (node as? NSPopUpButtonCell)?.menu : contextMenu
  }

  /// 이 자리를 오른쪽 클릭하면 뜨는 메뉴예요. 스크롤해야 보이면 먼저 스크롤해요.
  var contextMenu: NSMenu? {
    row.map { $0.table.scrollRowToVisible($0.index) }
    for case let scroll as NSScrollView in sequence(first: node, next: {
      $0.accessibilityParent?() as AnyObject?
    }) {
      let place = scroll.documentView?.convert(window.convertFromScreen(frame), from: nil)
      place.map { _ = scroll.documentView?.scrollToVisible($0) }
      window.layoutIfNeeded()
    }
    let center = window.convertPoint(fromScreen: CGPoint(x: frame.midX, y: frame.midY))
    guard
      let click = NSEvent.mouseEvent(
        with: .rightMouseDown,
        location: center,
        modifierFlags: [],
        timestamp: 0,
        windowNumber: window.windowNumber,
        context: nil,
        eventNumber: 0,
        clickCount: 1,
        pressure: 1,
      ),
      let hit = window.contentView?.superview?.hitTest(center)
    else { return nil }
    return sequence(first: hit, next: \.superview).lazy.compactMap { $0.menu(for: click) }.first
  }

  var frame: CGRect {
    node.accessibilityFrame?() ?? .zero
  }

  /// 세로 자리가 아래로 갈수록 커지게 뒤집은 `frame`이에요.
  var place: CGRect {
    CGRect(x: frame.minX, y: -frame.maxY, width: frame.width, height: frame.height)
  }
}

extension [String] {
  /// 묶어서 읽는 글자는 `, `로 이어져 있어요.
  fileprivate func includes(_ label: String) -> Bool {
    contains { ", \($0), ".contains(", \(label), ") }
  }
}

/// `List`와 `Table`의 줄이에요.
@MainActor
private struct Row: Equatable {
  let table: NSOutlineView
  let index: Int

  var isSelectable: Bool {
    guard let item = table.item(atRow: index) else { return false }
    return table.delegate?.outlineView?(table, shouldSelectItem: item) ?? true
  }

  var isPressable: Bool {
    isSelectable || table.isExpandable(table.item(atRow: index))
  }

  /// 줄을 옆으로 밀면 나오는 단추가 하는 일이에요.
  func swipeAction(_ label: String) -> (() -> Bool)? {
    let row = table.accessibilityChildren()?[index] as AnyObject?
    return row?.accessibilityCustomActions?()?.first { $0.name == label }?.handler
  }

  func press() {
    let item = table.item(atRow: index)
    if isSelectable {
      table.selectRowIndexes([index], byExtendingSelection: false)
    } else if table.isItemExpanded(item) {
      table.collapseItem(item)
    } else {
      table.expandItem(item)
    }
  }

  /// 마우스 없이 끌기를 시작하고 놓았다고 목록에 알려요.
  func drop(at other: Row) -> Bool {
    guard
      let list = table.dataSource,
      let item = table.item(atRow: index),
      let content = list.outlineView?(table, pasteboardWriterForItem: item),
      let target = table.item(atRow: other.index)
    else { return false }
    let section = table.parent(forItem: target)
    guard section as AnyObject? === table.parent(forItem: item) as AnyObject? else { return false }
    let place = table.childIndex(forItem: target) + (index < other.index ? 1 : 0)
    let drag = Drag(of: content, in: table)
    let session = NSDraggingSession()
    list.outlineView?(table, draggingSession: session, willBeginAt: .zero, forItems: [item])
    defer { list.outlineView?(table, draggingSession: session, endedAt: .zero, operation: .move) }
    guard
      list
        .outlineView?(
          table,
          validateDrop: drag,
          proposedItem: section,
          proposedChildIndex: place,
        ) == .move
    else { return false }
    return list.outlineView?(table, acceptDrop: drag, item: section, childIndex: place) ?? false
  }
}

/// 앱에서 뜨는 메뉴를 받아 바로 닫아요. 함께 도는 테스트가 띄운 것을 받지 않게 한 번에 하나만 둬요.
@MainActor
private final class MenuCatcher: NSObject {
  private(set) static weak var current: MenuCatcher?
  private(set) var menu: NSMenu?

  override init() {
    super.init()
    Self.current = self
    for (selector, name) in [
      (#selector(close), NSMenu.didBeginTrackingNotification),
      (#selector(take), NSMenu.didEndTrackingNotification),
    ] {
      NotificationCenter.default.addObserver(self, selector: selector, name: name, object: nil)
    }
  }

  /// 메뉴가 다 뜨기 전에 닫으면 SwiftUI는 그 창에서 메뉴를 더 띄우지 않아요.
  @objc
  private func close(_ notification: Notification) {
    (notification.object as? NSMenu)?.perform(
      #selector(NSMenu.cancelTrackingWithoutAnimation),
      with: nil,
      afterDelay: 0,
      inModes: [.eventTracking],
    )
  }

  /// 메뉴가 다 닫히기 전에 다른 메뉴를 띄우면 뜨지 않아요.
  @objc
  private func take(_ notification: Notification) {
    menu = notification.object as? NSMenu
  }
}

extension NSMenu {
  fileprivate var allItems: [NSMenuItem] {
    items.flatMap { [$0] + ($0.submenu?.allItems ?? []) }
  }

  fileprivate var choices: [String] {
    allItems.filter { !$0.title.isEmpty }.map { $0.isEnabled ? $0.title : "\($0.title)(꺼짐)" }
  }
}

private final class Drag: NSObject, NSDraggingInfo {
  let draggingPasteboard: NSPasteboard = .withUniqueName()
  let draggingSource: Any?
  let draggingDestinationWindow: NSWindow?
  let draggingSourceOperationMask: NSDragOperation = .every
  let draggingLocation: NSPoint = .zero
  let draggedImageLocation: NSPoint = .zero
  let draggedImage: NSImage? = nil
  let draggingSequenceNumber = 1
  let springLoadingHighlight: NSSpringLoadingHighlight = .none
  var draggingFormation: NSDraggingFormation = .default
  var animatesToDestination = false
  var numberOfValidItemsForDrop = 1

  @MainActor
  init(of content: any NSPasteboardWriting, in table: NSTableView) {
    draggingSource = table
    draggingDestinationWindow = table.window
    super.init()
    draggingPasteboard.writeObjects([content])
  }

  func slideDraggedImage(to _: NSPoint) {}
  func resetSpringLoading() {}
  func enumerateDraggingItems(
    options _: NSDraggingItemEnumerationOptions,
    for _: NSView?,
    classes _: [AnyClass],
    searchOptions _: [NSPasteboard.ReadingOptionKey: Any],
    using _: (NSDraggingItem, Int, UnsafeMutablePointer<ObjCBool>) -> Void,
  ) {}
}
