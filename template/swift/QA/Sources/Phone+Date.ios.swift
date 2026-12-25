import XCTest

/// 날짜와 시각을 고르는 칸이에요. 펼쳐진 바퀴와 달력에서는 바로 골라요. 값만 적힌 단추 모양이면 눌러서 뜬 것에서 골라요.
extension Phone {
  func pickDate(_ text: String, into label: String, in row: String?) async throws {
    let form = /(?:(\d{4})-(\d\d)-(\d\d))? ?(?:(\d\d):(\d\d))?/
    guard let (_, year, month, day, hour, minute) = text.wholeMatch(of: form)?.output, !text.isEmpty
    else {
      throw await problem("날짜나 시각이 아니에요: \(text). `2027-01-10 09:30`처럼 적어요.")
    }
    if let year = number(year), let month = number(month), let day = number(day) {
      try await unfold(label, in: row, isTime: false) { area in
        try await self.pickDay(year: year, month: month, day: day, in: area)
      }
    }
    if let hour = number(hour), let minute = number(minute) {
      try await unfold(label, in: row, isTime: true) { area in
        try await self.pickTime(hour: hour, minute: minute, in: area)
      }
    }
  }

  private func number(_ text: Substring?) -> Int? { text.flatMap { Int($0) } }

  private func unfold(
    _ label: String,
    in row: String?,
    isTime: Bool,
    pick: (CGRect) async throws -> Void,
  ) async throws {
    let (part, point) = try await reach(label, isWhole: true) { sight in
      let picker = try sight.field(label, in: row)
      let inside = sight.items.filter { picker.frame.contains($0.frame.center) }
      if
        inside
          .contains(where: { $0.type == .pickerWheel || !isTime && $0.identifier == "DatePicker.Show"
          })
      {
        return picker
      }
      // 날짜와 시각을 함께 고르는 칸은 단추 안에 날짜 단추와 시각 단추가 따로 있어요.
      let button = inside
        .filter { $0.type == .button && ($0.value ?? $0.label).contains(":") == isTime }
        .min { $0.frame.width < $1.frame.width }
      guard let button else {
        throw Sight.Miss(
          reason: isTime
            ? "시각은 고르지 않는 칸이에요: \(label)."
            : "날짜는 고르지 않는 칸이에요: \(label)."
        )
      }
      return button
    }
    guard part.type == .button else { return try await pick(part.frame) }
    finger(point).tap()
    let edge = "PopoverDismissRegion"
    try await retry { [self] in
      guard try look().items.contains(where: { $0.identifier == edge })
      else { throw Sight.Miss(reason: "날짜나 시각을 고를 것이 뜨지 않았어요.") }
    }
    let screen = try await still().screen
    try await pick(screen)
    finger(CGPoint(x: screen.minX + 2, y: screen.midY)).tap()
    try await retry { [self] in
      guard try !look().items.contains(where: { $0.identifier == edge })
      else { throw Sight.Miss(reason: "날짜나 시각을 고르던 것이 닫히지 않았어요.") }
    }
  }

  private func pickDay(year: Int, month: Int, day: Int, in area: CGRect) async throws {
    let isCalendar = try look().items.contains { item in
      item.identifier == "DatePicker.Show" && area.contains(item.frame.center)
    }
    if isCalendar {
      try await press("DatePicker.Show", within: area)
    }
    for wheel in try await wheels(in: area) {
      switch Wheel(wheel.value ?? "") {
      case .date: try await turn(wheel, to: DateComponents(year: year, month: month, day: day))

      case .year: try await adjust(wheel, to: "\(year)")

      case .month(let isKorean):
        try await adjust(
          wheel,
          to: isKorean
            ? "\(month)월"
            : Calendar.english.monthSymbols[month - 1],
        )

      case .day: try await adjust(wheel, to: "\(day)")

      case .half,
           .hour,
           .minute: continue
      }
    }
    guard isCalendar else { return }
    try await press("DatePicker.Hide", within: area)
    try await retry { [self] in
      let items = try look().items.filter { area.contains($0.frame.center) }
      let number = items.first { $0.type == .staticText && $0.label.filter(\.isNumber) == "\(day)" }
      guard let number else { throw Sight.Miss(reason: "달력에 없는 날이에요: \(day).") }
      finger(number.frame.center).tap()
    }
  }

  private func pickTime(hour: Int, minute: Int, in area: CGRect) async throws {
    let wheels = try await wheels(in: area)
    let hasHalf = wheels.contains { Wheel($0.value ?? "") == .half }
    for wheel in wheels {
      switch Wheel(wheel.value ?? "") {
      case .half:
        let isKorean = wheel.value?.hasPrefix("오") == true
        try await adjust(wheel, to: hour < 12 ? isKorean ? "오전" : "AM" : isKorean ? "오후" : "PM")

      case .hour: try await adjust(wheel, to: "\(hasHalf ? (hour + 11) % 12 + 1 : hour)")

      case .minute: try await adjust(wheel, to: minute < 10 ? "0\(minute)" : "\(minute)")

      case .date,
           .year,
           .month,
           .day: continue
      }
    }
  }

  private func press(_ identifier: String, within area: CGRect) async throws {
    let (item, _) = try await settled { sight in
      guard
        let item = sight.items
          .first(where: { $0.identifier == identifier && area.contains($0.frame.center) })
      else { throw Sight.Miss(reason: "달력이 뜨지 않았어요.") }
      return item
    }
    finger(item.frame.center).tap()
  }

  private func wheels(in area: CGRect) async throws -> [Sight.Item] {
    try await still().items.filter { $0.type == .pickerWheel && area.contains($0.frame.center) }
  }

  private func adjust(_ wheel: Sight.Item, to value: String) async throws {
    try await element(wheel).adjust(toPickerWheelValue: value)
  }

  /// 달과 날이 한 바퀴에 있으면 Xcode의 `adjust`가 지금 값을 읽지 못해서 손가락으로 돌려요.
  private func turn(_ wheel: Sight.Item, to asked: DateComponents) async throws {
    let calendar = Calendar.english
    guard let target = calendar.date(from: asked) else { return }
    var days = [String: Int]()
    for style in [Date.VerbatimFormatStyle.koreanDay, .englishDay] {
      for away in -400...400 {
        let day = calendar.date(byAdding: .day, value: away, to: target) ?? target
        days[day.formatted(style)] = away
        if calendar.isDateInToday(day) {
          days["오늘"] = away
          days["Today"] = away
        }
      }
    }
    var isThere = false
    while true {
      let shown = try await still().items
        .first { $0.type == .pickerWheel && $0.frame == wheel.frame }?.value ?? ""
      guard let away = days[shown] else { throw await problem("날짜 바퀴를 읽지 못했어요: \(shown).") }
      if away == 0, isThere {
        return
      }
      isThere = away == 0
      let distance = CGFloat(min(max(away, -4), 4)) * 32
      if away != 0 {
        slip(
          from: CGPoint(x: wheel.frame.midX, y: wheel.frame.midY - distance / 2),
          to: CGPoint(x: wheel.frame.midX, y: wheel.frame.midY + distance / 2),
        )
      }
      try await Task.sleep(for: .milliseconds(200))
    }
  }
}

/// 바퀴에 적힌 것으로 알아낸, 그 바퀴가 고르는 것이에요. 한국어와 영어로 켠 앱을 읽어요.
private enum Wheel: Equatable {
  case date, year, month(isKorean: Bool), day, half, hour, minute

  init(_ shown: String) {
    self =
      if ["AM", "PM", "오전", "오후"].contains(shown) { .half }
      else if shown.contains(/시$|clock$/) { .hour }
      else if shown.contains(/분$|minutes?$/) { .minute }
      else if shown.contains(/월.*일|\D \d+$|^오늘$|^Today$/) { .date }
      else if shown.contains(/^\d{4}/) { .year }
      else if shown.contains(/월$|^\D+$/) { .month(isKorean: shown.hasSuffix("월")) }
      else { .day }
  }
}

extension Calendar {
  fileprivate static let english: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.locale = Locale(identifier: "en_US")
    return calendar
  }()
}

/// 달과 날이 함께 있는 바퀴에 적히는 모양이에요.
extension Date.VerbatimFormatStyle {
  fileprivate static let englishDay: Self = .init(
    format: "\(weekday: .abbreviated), \(month: .abbreviated) \(day: .defaultDigits)",
    locale: Locale(identifier: "en_US"),
    timeZone: .current,
    calendar: .english,
  )
  fileprivate static let koreanDay: Self = .init(
    format: "\(month: .defaultDigits)월 \(day: .defaultDigits)일, \(weekday: .abbreviated)",
    locale: Locale(identifier: "ko_KR"),
    timeZone: .current,
    calendar: .english,
  )
}
