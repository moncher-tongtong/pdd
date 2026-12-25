"""앱 템플릿의 SwiftLint 커스텀 규칙이 어긴 줄을 잡고 멀쩡한 줄은 두는지 봐요."""

import json
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[2]
CONFIG = REPOSITORY / "template/swift/dot-swiftlint.yml"
EXAMPLE = re.compile(r"^ *```swift\n(.*?)^ *```", re.MULTILINE | re.DOTALL)

# 어느 폴더에 있는지까지 보는 규칙의 조각을 둘 자리예요. 나머지는 폴더를 가리지 않아요.
PLACES = {
    "adapter_without_outside": "Sources/Adapters",
    "scenario_hidden_failure": "QA/Sources",
    "scenario_timed_wait": "QA/Sources",
}

CAUGHT = {
    "adapter_without_outside": [
        "import SwiftUI\npublic import Core\n\nstruct A {}",
        "// import Photos\nstruct A {}",
    ],
    "suppression_without_reason": [
        "// swiftlint:disable:next force_try\nlet a = try! load()",
        "// swiftformat:disable:next redundantSelf",
        "// periphery:ignore",
    ],
    "periphery_ignore_all": ["// periphery:ignore:all - 나중에 봐요"],
    "diagnose_without_reason": ["@diagnose(DeprecatedDeclaration, as: ignored)\nfunc a() {}"],
    "abbreviated_name": ["let req = 1", "let loginBtn = 1", "func open(imgURL: URL) {}"],
    "chained_string_replacement": [
        'let a = b.replacingOccurrences(of: "<", with: "").replacingOccurrences(of: ">", with: "")',
        'let a = b.replacing("<", with: "")\n  .replacing(">", with: "")',
    ],
    "empty_catch": ["do { try a() } catch {}", "do { try a() } catch let error {\n}"],
    "hand_rolled_progress": [
        "isSaving = true\ndefer { isSaving = false }",
        "do { try a() } catch { problem = error.message }",
        "do { try a() } catch { self.problem = error.localizedDescription }",
    ],
    "one_type_per_file": [
        "struct A {}\n\nenum B {}",
        "/// 설명이에요.\npublic protocol A {}\n\n@MainActor public final class B {}",
    ],
    "standard_output": ['print("a")', "func a() { Swift.dump(b) }"],
    "unloaded_shown_as_empty": [
        "func menu(for photo: Photo) -> some View {\n  let photos = model.photos.value ?? []\n  Menu(b) {\n    if photos.isEmpty { Text(c) }\n  }\n}",
        "var photos: [Photo] {\n  model.photos.value?.photos ?? []\n}\n\nvar a: some View {\n  if photos.isEmpty { Text(c) }\n}",
        "func menu(\n  for photo: Photo,\n) -> some View {\n  let photos = model.photos.value ?? []\n  if\n    !isEditing,\n    photos.isEmpty\n  {\n    Text(c)\n  }\n}",
        "var a: some View {\n  @Bindable var model = model\n  let photos = model.photos.value?\n    .filter { $0.title.contains(search) }\n    ?? []\n  if photos.isEmpty { Text(c) }\n}",
        "var a: some View {\n  let photos = model.photos.value ?? []\n  PhotoCount(photos: photos)\n  if model.me.value == nil { Text(d) }\n  if photos.isEmpty { Text(c) }\n}",
    ],
    "untyped_dictionary_return": ["func a() -> [String: Any] { [:] }"],
    "assume_isolated": ["MainActor.assumeIsolated { a() }"],
    "global_dispatch_queue": ["DispatchQueue.main.async { a() }", "DispatchQueue.global().async { a() }"],
    "legacy_lock": ["let a = NSLock()", "let a = OSAllocatedUnfairLock()"],
    "nonisolated_unsafe": ["nonisolated(unsafe) var a = 1"],
    "preconcurrency": ["@preconcurrency import Core"],
    "task_detached": ["Task.detached { await a() }"],
    "task_sleep_nanoseconds": ["try await Task.sleep(nanoseconds: 1)"],
    "thread_blocking_wait": ["let a = DispatchSemaphore(value: 0)", "Thread.sleep(forTimeInterval: 1)", "sleep(1)"],
    "unchecked_sendable": ["final class A: @unchecked Sendable {}"],
    "unsafe_continuation": ["await withUnsafeContinuation { $0.resume() }"],
    "scenario_hidden_failure": [
        'if (try? await phone.shows("저장했어요")) == nil { a() }',
        'do { try await phone.press("저장") } catch { a() }',
        "throw XCTSkip()",
    ],
    "scenario_timed_wait": ["try await Task.sleep(for: .seconds(1))", "_ = alert.waitForExistence(timeout: 3)"],
    "any_view": ["let a = AnyView(b)"],
    "conditional_row_in_lazy_container": [
        "let a = List {\n  ForEach(photos) { photo in\n    if photo.isSaved { Text(photo.title) }\n  }\n}",
        "let a = List(photos) { photo in\n  switch photo.kind { default: Text(photo.title) }\n}",
        "let a = LazyVGrid(columns: columns(3)) {\n  ForEach(photos, id: \\.id) { photo in\n    if photo.isSaved { Text(photo.title) }\n  }\n}",
    ],
    "legacy_formatter": ["let a = DateFormatter()", "let a = NumberFormatter()"],
    "model_change_told_back": [
        "let a = b.onChange(of: model.isOn) { Task { await model.load() } }",
        "let a = b.onChange(of: model.path) { _, path in\n  if path.isEmpty {\n    model.list.load()\n  }\n}",
    ],
    "observable_object": ["final class A: ObservableObject {}", "@StateObject private var a = b"],
    "position_as_identity": [
        "let a = ForEach(Array(photos.enumerated()), id: \\.offset) { Text($0.element.title) }",
        "let a = ForEach(photos.indices, id: \\.self) { Text(photos[$0].title) }",
    ],
    "tap_gesture": ["let a = Text(title).onTapGesture { open() }"],
    "task_in_on_appear": ["let a = Text(title).onAppear { Task { await load() } }"],
}

ALLOWED = {
    "adapter_without_outside": ["import Core\nimport UserNotifications\n\nstruct A {}", "public import os\n\nstruct A {}"],
    "suppression_without_reason": [
        "// swiftlint:disable:next force_try - 번들에 든 파일이라 늘 읽혀요\nlet a = try! load()",
        "// periphery:ignore - 합성된 Equatable이 읽어요",
        'let a = "swiftlint:disable"',
    ],
    "periphery_ignore_all": ["// periphery:ignore - 합성된 Equatable이 읽어요"],
    "diagnose_without_reason": ['@diagnose(DeprecatedDeclaration, as: ignored, reason: "iOS 18")\nfunc a() {}'],
    "abbreviated_name": ["let request = 1", "let image = 1", "let imagined = 1", "// req를 줄이지 않아요"],
    "chained_string_replacement": ['let a = b.replacing(" ", with: "")', "// a.replacing(b).replacing(c)"],
    "empty_catch": ["do { try a() } catch { failure = error }", "do { try a() } catch is CancellationError {}"],
    "hand_rolled_progress": [
        "defer { file.close() }",
        "do { try a() } catch { failure = error }",
        "if last == error.message { return }",
        "let reason = error.localizedDescription\nlogger.error(\"\\(reason)\")",
    ],
    "one_type_per_file": [
        "struct A {\n  enum B {}\n}\n\nprivate struct C {}\n\nextension A {}",
        'struct A {}\n\nlet a = """\nstruct B {}\n"""',
        "struct A {}\n\n/*\nstruct B {}\n*/",
    ],
    "standard_output": ["log.print(a)", "footprint(a)", '// print("a")', 'let a = "print(b)"'],
    "unloaded_shown_as_empty": [
        "var a: some View {\n  let photos = model.photos.value?.photos ?? []\n  Menu(b) { ForEach(photos) { Text($0.title) } }.disabled(photos.isEmpty)\n}",
        "var a: some View {\n  if let list = model.photos.value, list.photos.isEmpty { Text(c) }\n}",
        "var a: some View {\n  let photos = model.photos.value ?? []\n  if model.photos.value == nil {\n    ProgressView()\n  } else if photos.isEmpty {\n    Text(c)\n  }\n}",
        "var a: some View {\n  let photos = model.photos.value ?? []\n  if photos.isEmpty, model.photos.value != nil { Text(c) }\n}",
        "var a: some View {\n  if model.album.value != nil {\n    let saved = model.album.value?.photos.filter(\\.isSaved) ?? []\n    if saved.isEmpty { Text(c) }\n  }\n}",
        "var a: some View {\n  guard model.album.value != nil else { return Text(d) }\n  let saved = model.album.value?.photos ?? []\n  if saved.isEmpty { return Text(c) }\n}",
        "var saved: [Photo] { model.album.value?.photos ?? [] }\n\nvar a: some View {\n  if let album = model.album.value {\n    Text(album.title)\n    if saved.isEmpty { Text(c) }\n  }\n}",
        "var a: some View {\n  if model.photos.value != nil { grid } else { ProgressView() }\n}\n\nvar grid: some View {\n  let photos = model.photos.value ?? []\n  return VStack { if photos.isEmpty { Text(c) } }\n}",
        "func shows(_ photo: Photo) -> Bool {\n  let chosen = model.tags.value?.filter(\\.isChosen) ?? []\n  if chosen.isEmpty { return true }\n  return chosen.contains(photo.tag)\n}",
        "var a: some View {\n  if let query = model.query {\n    ForEach(model.photos.value ?? []) { Text($0.title) }\n    if query.isEmpty { Text(c) }\n  }\n}",
        "var count: Int {\n  let photos = model.album.value?.photos ?? []\n  return photos.count\n}\n\nvar a: some View {\n  ForEach(model.days) { photos in\n    if photos.isEmpty { Text(c) }\n  }\n}",
        "var photos: [Photo] { model.photos.value ?? [] }\n\nfunc names(_ photos: [Photo]) -> some View {\n  if photos.isEmpty { Text(c) }\n}",
        "var photos: [Photo] { model.photos.value ?? [] }\n\nstruct Grid: View {\n  let photos: [Photo]\n  var body: some View {\n    if photos.isEmpty { Text(c) }\n  }\n}",
    ],
    "untyped_dictionary_return": ["func a(_ b: [String: Any]) -> Int { b.count }"],
    "assume_isolated": ["// assumeIsolated"],
    "global_dispatch_queue": ['let a = DispatchQueue(label: "upload")'],
    "legacy_lock": ["let a = Mutex(1)"],
    "nonisolated_unsafe": ["nonisolated let a = 1"],
    "preconcurrency": ["// @preconcurrency"],
    "task_detached": ["Task { await a() }"],
    "task_sleep_nanoseconds": ["try await Task.sleep(for: .seconds(1))"],
    "thread_blocking_wait": ["try await Task.sleep(for: .seconds(1))", "clock.sleep(1)"],
    "unchecked_sendable": ["struct A: Sendable {}"],
    "unsafe_continuation": ["await withCheckedContinuation { $0.resume() }"],
    "scenario_hidden_failure": ['try await phone.press("저장")'],
    "scenario_timed_wait": ['try await phone.shows("저장했어요", within: .seconds(15))'],
    "any_view": ["/// AnyView를 쓰지 않아요.\nlet a = 1"],
    "conditional_row_in_lazy_container": [
        "let a = List(photos) { photo in\n  PhotoRow(photo: photo)\n}",
        "let a = VStack {\n  if isEmpty { Text(title) }\n}",
        "let a = List {\n  if isEmpty { Text(title) }\n}",
    ],
    "legacy_formatter": ["let a = Text(date, format: .dateTime.year())", "let a = PhotoFormatter()"],
    "model_change_told_back": [
        "let a = b.onChange(of: model.isSaved) { dismiss() }",
        "let a = b.onChange(of: scenePhase) { model.load() }",
        "let a = b.onChange(of: model.isSaved) { dismiss() }\n\nfunc c() { model.load() }",
    ],
    "observable_object": ["@Observable final class A {}", "@State private var a = b"],
    "position_as_identity": [
        "let a = ForEach(photos) { Text($0.title) }",
        "let a = ForEach(Array(photos.enumerated()), id: \\.element.id) { Text($0.element.title) }",
    ],
    "tap_gesture": ["let a = Button(title) { open() }"],
    "task_in_on_appear": ["let a = Text(title).task { await load() }", "let a = Text(title).onAppear { open() }"],
}


def violations(files):
    """`(경로, 코드)`마다 걸린 규칙을 `(파일의 이름, 규칙)`으로 돌려줘요."""
    with tempfile.TemporaryDirectory() as folder:
        for path, code in files:
            Path(folder, path).parent.mkdir(parents=True, exist_ok=True)
            Path(folder, path).write_text(code + "\n", encoding="utf-8")
        done = subprocess.run(
            ["swiftlint", "lint", "--quiet", "--no-cache", "--reporter", "json", "--config", CONFIG, folder],
            capture_output=True, text=True,
        )
    if done.stderr:
        raise AssertionError(done.stderr)
    return [(Path(one["file"]).stem, one["rule_id"]) for one in json.loads(done.stdout)]


def caught_rules(samples):
    """`(규칙, 코드 조각)`마다 걸린 규칙의 이름을 차례로 돌려줘요."""
    rules = [set() for _ in samples]
    files = [(f"{PLACES.get(rule, '.')}/{index}.swift", code) for index, (rule, code) in enumerate(samples)]
    for name, rule in violations(files):
        rules[int(name)].add(rule)
    return rules


class SwiftLintRulesTests(unittest.TestCase):
    def test_커스텀_규칙마다_잡을_줄과_둘_줄이_있어요(self):
        section = CONFIG.read_text(encoding="utf-8").split("\ncustom_rules:\n")[1]
        rules = set(re.findall(r"^  (\w+):$", section, re.MULTILINE))
        self.assertEqual(rules, CAUGHT.keys())
        self.assertEqual(rules, ALLOWED.keys())

    def test_어긴_줄을_잡아요(self):
        samples = [(rule, code) for rule, codes in CAUGHT.items() for code in codes]
        for (rule, code), caught in zip(samples, caught_rules(samples)):
            with self.subTest(rule=rule, code=code):
                self.assertIn(rule, caught)

    def test_멀쩡한_줄은_두어요(self):
        samples = [(rule, code) for rule, codes in ALLOWED.items() for code in codes]
        for (rule, code), caught in zip(samples, caught_rules(samples)):
            with self.subTest(rule=rule, code=code):
                self.assertNotIn(rule, caught)

    def test_시나리오_규칙은_도구에만_보지_않아요(self):
        names = ["Phone", "Phone+Date", "PhoneNumberQA"]
        files = [(f"QA/Sources/{name}.swift", "try await Task.sleep(for: .seconds(1))") for name in names]
        self.assertEqual(violations(files), [("PhoneNumberQA", "scenario_timed_wait")])

    def test_스킬의_예제는_규칙을_지켜요(self):
        skills = (REPOSITORY / "plugins/swift/skills").rglob("*.md")
        samples = [(path, code) for path in skills for code in EXAMPLE.findall(path.read_text(encoding="utf-8"))]
        self.assertTrue(samples)
        for (path, code), caught in zip(samples, caught_rules(samples)):
            with self.subTest(path=path, code=code):
                self.assertEqual(caught, set())


if __name__ == "__main__":
    unittest.main()
