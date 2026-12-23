import json
import os
import subprocess
import sys
import tempfile
import unittest

HOOKS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "swift", "hooks")
sys.path.insert(0, HOOKS)
from block_direct_xcode import runs_xcode  # noqa: E402

BLOCKED = [
    "xcodebuild test -scheme Shop",
    "/usr/bin/xcodebuild -list",
    "xcrun simctl list devices",
    "xcrun --sdk iphoneos xcodebuild build",
    "set -o pipefail; xcodebuild build 2>&1 | xcsift",
    "cd App && xcodebuild build",
    "echo 빌드해요\nxcodebuild build",
    "NSUnbufferedIO=YES xcodebuild build",
    "env A=1 xcodebuild build",
    "time xcodebuild build",
    "if ! xcodebuild build; then echo 실패; fi",
    "version=$(xcodebuild -version)",
    "bash -c 'xcodebuild build'",
    "mise exec -- xcodebuild build",
    "cat <<EOF > a.txt\n글\nEOF\nxcodebuild build",
]

ALLOWED = [
    "mise run build",
    "mise run check",
    "mise run test --only ShopTests/TestNameTests",
    "grep -rn xcodebuild mise.toml",
    "grep -E 'xcodebuild|simctl' mise.toml | head",
    "git commit -m 'xcodebuild를 mise 태스크로 옮김'",
    'git commit -m "빌드를 옮김\n\nxcodebuild를 직접 부르지 않아요"',
    "cat <<'EOF' > a.md\nxcodebuild build\nEOF",
    "# xcodebuild는 쓰지 않아요\nls",
    "which xcodebuild",
    "xcrun swift --version",
    "ls .build/xcodebuild",
    "echo 'xcodebuild",
]


class RunsXcodeTests(unittest.TestCase):
    def test_직접_부르는_명령을_찾아요(self):
        for command in BLOCKED:
            with self.subTest(command=command):
                self.assertTrue(runs_xcode(command))

    def test_글자로만_들어_있으면_두어요(self):
        for command in ALLOWED:
            with self.subTest(command=command):
                self.assertFalse(runs_xcode(command))


class HookTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = folder.name

    def run_hook(self, stdin):
        done = subprocess.run(
            [sys.executable, os.path.join(HOOKS, "block_direct_xcode.py")],
            input=stdin, capture_output=True, text=True,
            env={**os.environ, "CLAUDE_PROJECT_DIR": self.root},
        )
        return done.returncode, done.stderr

    def test_앱에서만_막고_쓸_태스크를_알려요(self):
        payload = json.dumps({"tool_input": {"command": "xcodebuild build"}})
        self.assertEqual(self.run_hook(payload), (0, ""))
        os.makedirs(os.path.join(self.root, "product"))
        open(os.path.join(self.root, "product", "map.json"), "w").close()
        code, message = self.run_hook(payload)
        self.assertEqual(code, 2)
        self.assertIn("mise run build", message)

    def test_읽을_수_없는_입력이면_조용해요(self):
        self.assertEqual(self.run_hook("{"), (0, ""))


if __name__ == "__main__":
    unittest.main()
