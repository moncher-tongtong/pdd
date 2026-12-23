import json
import os
import subprocess
import sys
import tempfile
import unittest

HOOKS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "swift", "hooks")
sys.path.insert(0, HOOKS)
from flag_added_comments import added_comments  # noqa: E402

CODE = "import Core\n\nlet a = 1\n"


class AddedCommentsTests(unittest.TestCase):
    def test_늘어난_주석의_줄_번호를_말해요(self):
        new = "import Core\n\n// a를 1로 둬요\nlet a = 1\n/* 임시로\n   막아 둬요 */\nlet b = 2\n"
        self.assertEqual(added_comments(CODE, new), [3, 5])

    def test_원래_있던_주석은_조용해요(self):
        old = CODE + "// 설명\nlet b = 2\n"
        self.assertEqual(added_comments(old, old.replace("let b = 2", "let b = 3")), [])

    def test_글만_고친_주석은_조용해요(self):
        old = CODE + "// 옛 이름 foo를 불러요\nlet b = 2\n"
        self.assertEqual(added_comments(old, old.replace("옛 이름 foo", "새 이름 bar")), [])

    def test_주석을_고치면서_하나_더하면_더한_것만_걸려요(self):
        old = CODE + "// 옛 설명\nlet b = 2\n"
        self.assertEqual(added_comments(old, CODE + "// 고친 설명\n// 더한 설명\nlet b = 2\n"), [5])

    def test_코드와_함께_옮긴_주석은_조용해요(self):
        first, second = "// 첫째\nfunc first() {}\n", "// 둘째\nfunc second() {}\n"
        self.assertEqual(added_comments(CODE + first + second, CODE + second + first), [])

    def test_있던_주석을_베껴_더하면_걸려요(self):
        old = CODE + "// 설명\nlet b = 2\n"
        self.assertEqual(added_comments(old, old + "// 설명\nlet c = 3\n"), [6])

    def test_문서_주석은_조용해요(self):
        new = "import Core\n\n/// 사진 한 장이에요.\n/** 여러 줄로 적은\n    문서 주석이에요. */\nlet a = 1\n"
        self.assertEqual(added_comments(CODE, new), [])

    def test_도구와_단락을_나누는_주석은_조용해요(self):
        kept = [
            "// MARK: - Private",
            "// swiftformat:disable:next redundantSelf",
            "// swiftlint:disable:next force_cast",
            "// periphery:ignore",
            "// given",
            "// when: 버튼을 눌러요",
            "// then",
        ]
        self.assertEqual(added_comments(CODE, CODE + "\n".join(kept) + "\nlet b = 2\n"), [])

    def test_파일_헤더는_조용해요(self):
        self.assertEqual(added_comments("", "//\n//  Shop.swift\n//\n\n" + CODE), [])

    def test_여러_줄_문자열_안의_빗금은_조용해요(self):
        new = CODE + 'let source = """\n  // 주석이 아니에요\n  """\n// 주석이에요\nlet b = 2\n'
        self.assertEqual(added_comments(CODE, new), [7])


class HookTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = folder.name
        self.write("product/map.json", "{}")

    def write(self, name, text):
        path = os.path.join(self.root, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as file:
            file.write(text)
        return path

    def run_hook(self, name, text, response):
        payload = {"tool_input": {"file_path": self.write(name, text)}, "tool_response": response}
        return self.run_with(json.dumps(payload))

    def run_with(self, stdin):
        done = subprocess.run(
            [sys.executable, os.path.join(HOOKS, "flag_added_comments.py")],
            input=stdin, capture_output=True, text=True,
            env={**os.environ, "CLAUDE_PROJECT_DIR": self.root},
        )
        return done.returncode, done.stderr

    def test_있던_파일에_주석이_늘면_줄_번호를_되먹여요(self):
        code, message = self.run_hook(
            "Core/Sources/A.swift", CODE + "// 설명\nlet b = 2\n", {"originalFile": CODE}
        )
        self.assertEqual(code, 2)
        self.assertIn("1줄 늘었어요(4행)", message)

    def test_새_파일의_주석을_되먹여요(self):
        code, message = self.run_hook(
            "A.swift", CODE + "// 설명\n", {"type": "create", "originalFile": None}
        )
        self.assertEqual(code, 2)
        self.assertIn("(4행)", message)

    def test_고치기_전_내용을_모르면_조용해요(self):
        self.assertEqual(self.run_hook("A.swift", CODE + "// 설명\n", {"originalFile": None}), (0, ""))

    def test_Swift가_아니면_조용해요(self):
        self.assertEqual(self.run_hook("a.ts", "let a\n// 설명\n", {"originalFile": ""}), (0, ""))

    def test_PDD_앱이_아니면_조용해요(self):
        os.remove(os.path.join(self.root, "product/map.json"))
        self.assertEqual(self.run_hook("A.swift", CODE + "// 설명\n", {"originalFile": CODE}), (0, ""))

    def test_읽을_수_없는_입력이면_조용해요(self):
        self.assertEqual(self.run_with("{"), (0, ""))


if __name__ == "__main__":
    unittest.main()
