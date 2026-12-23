import json
import os
import subprocess
import sys
import tempfile
import unittest

HOOKS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "swift", "hooks")
sys.path.insert(0, HOOKS)
from lint_edited_swift import changed_lines  # noqa: E402

CODE = "import Core\n\nlet a = 1\n"


class ChangedLinesTests(unittest.TestCase):
    def test_더하거나_고친_줄만_말해요(self):
        self.assertEqual(changed_lines(CODE, "import Core\n\nlet a = 2\nlet b = 1\n"), {3, 4})

    def test_새_파일은_모든_줄이에요(self):
        self.assertEqual(changed_lines("", CODE), {1, 2, 3})

    def test_지우기만_하면_없어요(self):
        self.assertEqual(changed_lines(CODE, "import Core\n"), set())


class HookTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = folder.name
        self.write("product/map.json", "{}")
        self.write(".swiftlint.yml", "strict: true\n")

    def write(self, name, text):
        path = os.path.join(self.root, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as file:
            file.write(text)
        return path

    def fake_mise(self, output):
        """앱의 SwiftLint 대신 정한 글을 내놓아요."""
        self.write("output", output)
        os.chmod(self.write("bin/mise", '#!/bin/sh\ncat "$CLAUDE_PROJECT_DIR/output"\nexit 2\n'), 0o755)

    def run_hook(self):
        payload = {
            "tool_input": {"file_path": self.write("A.swift", CODE + "let b = 1\n")},
            "tool_response": {"originalFile": CODE},
        }
        done = subprocess.run(
            [sys.executable, os.path.join(HOOKS, "lint_edited_swift.py")],
            input=json.dumps(payload), capture_output=True, text=True,
            env={"PATH": os.path.join(self.root, "bin") + ":/bin", "CLAUDE_PROJECT_DIR": self.root},
        )
        return done.returncode, done.stderr

    def violations(self, *lines):
        return json.dumps([{"line": line, "rule_id": "force_try", "reason": "까닭"} for line in lines])

    def test_고친_줄의_위반만_되먹여요(self):
        self.fake_mise(self.violations(3, 4))
        code, message = self.run_hook()
        self.assertEqual(code, 2)
        self.assertIn("1건", message)
        self.assertIn("4행 force_try: 까닭", message)

    def test_고친_줄에_위반이_없으면_조용해요(self):
        self.fake_mise(self.violations(3))
        self.assertEqual(self.run_hook(), (0, ""))

    def test_앱에_설정이_없으면_조용해요(self):
        self.fake_mise(self.violations(4))
        os.remove(os.path.join(self.root, ".swiftlint.yml"))
        self.assertEqual(self.run_hook(), (0, ""))

    def test_앱에_SwiftLint나_mise가_없으면_조용해요(self):
        self.assertEqual(self.run_hook(), (0, ""))
        self.fake_mise("")
        self.assertEqual(self.run_hook(), (0, ""))


if __name__ == "__main__":
    unittest.main()
