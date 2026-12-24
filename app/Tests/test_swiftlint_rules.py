"""맥앱에만 더한 SwiftLint 규칙이 어긴 줄을 잡고 멀쩡한 줄은 두는지, 앱 템플릿의 규칙도 그대로 보는지 봐요."""

import json
import subprocess
import tempfile
import unittest
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[2]
CONFIGS = [REPOSITORY / "template/swift/dot-swiftlint.yml", REPOSITORY / "app/swiftlint.yml"]

CAUGHT = [
    ("fixed_font_size", "Row.swift", "let a = Text(title).font(.system(size: 12, weight: .bold))"),
    ("focus_on_appear", "Row.swift", "let a = b.onAppear { isFocused = true }"),
    ("focus_on_appear", "Row.swift", "let a = b.task(id: c) { focused = .label }"),
    ("hidden_dialog_title", "Row.swift", 'let a = b.confirmationDialog("지울까요?", isPresented: $c) {}'),
    ("pale_main_button", "Row.swift", "let a = Button(title) {}.buttonStyle(.touch(.borderedProminent))"),
    ("particle_after_value", "Row.swift", 'let a = "\\(name)을 지울까요?"'),
    ("particle_after_value", "Row.swift", 'let a = "\\(name(of: b))로 가요."'),
    ("small_touch_target", "Row.swift", "let a = Button(title) {}.buttonStyle(.plain)"),
    ("small_touch_target", "Row.swift", "let a = Button(title) {}.buttonStyle(.borderless)"),
    ("tap_gesture", "Row.swift", "let a = Text(title).onTapGesture { open() }"),
]

ALLOWED = [
    ("fixed_font_size", "Row.swift", "let a = Text(title).font(.system(size: size))"),
    ("fixed_font_size", "Font+Card.swift", "let a = Font.system(size: 13)"),
    ("focus_on_appear", "Row.swift", "let a = b.onPlaced { isFocused = true }"),
    (
        "hidden_dialog_title",
        "Row.swift",
        'let a = b.confirmationDialog(\n  "지울까요?",\n  isPresented: $c,\n  titleVisibility: .visible,\n) {}',
    ),
    ("pale_main_button", "Style/ProminentStyle.swift", "let a = Button(title) {}.buttonStyle(.borderedProminent)"),
    ("particle_after_value", "Row.swift", 'let a = "\\(name) 님이 지웠어요."'),
    ("particle_after_value", "Row.swift", 'let a = "\\(name)에서 나가요."'),
    ("small_touch_target", "Row.swift", "let a = Button(title) {}.buttonStyle(.touch(.plain))"),
    ("small_touch_target", "Map/MapBoard.swift", "let a = Button(title) {}.buttonStyle(.plain)"),
]


def caught_rules(path, code):
    with tempfile.TemporaryDirectory() as folder:
        file = Path(folder) / path
        file.parent.mkdir(exist_ok=True)
        file.write_text(code + "\n", encoding="utf-8")
        configs = [argument for config in CONFIGS for argument in ("--config", str(config))]
        done = subprocess.run(
            ["swiftlint", "lint", "--quiet", "--no-cache", "--reporter", "json", *configs, str(file)],
            capture_output=True, text=True,
        )
    if done.stderr:
        raise AssertionError(done.stderr)
    return {violation["rule_id"] for violation in json.loads(done.stdout)}


class SwiftLintRulesTests(unittest.TestCase):
    def test_어긴_줄을_잡아요(self):
        for rule, path, code in CAUGHT:
            with self.subTest(rule=rule, path=path, code=code):
                self.assertIn(rule, caught_rules(path, code))

    def test_멀쩡한_줄은_두어요(self):
        for rule, path, code in ALLOWED:
            with self.subTest(rule=rule, path=path, code=code):
                self.assertNotIn(rule, caught_rules(path, code))


if __name__ == "__main__":
    unittest.main()
