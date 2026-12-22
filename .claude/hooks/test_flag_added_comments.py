# -*- coding: utf-8 -*-
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from flag_added_comments import added_comments, edited_offsets  # noqa: E402

HEADER = "import { fetch } from './fetch';\n\n"


class AddedCommentsTests(unittest.TestCase):
    def found(self, old, new):
        return added_comments(old, new, [HEADER.count("\n")])

    def test_새_설명_주석은_줄_번호와_함께_걸려요(self):
        new = "function load() {\n  // 서버가 가끔 빈 값을 줘서 한 번 더 불러요\n  fetch();\n}\n"
        self.assertEqual(
            self.found("function load() {\n  fetch();\n}\n", new),
            [(4, "// 서버가 가끔 빈 값을 줘서 한 번 더 불러요")],
        )

    def test_새_문서_주석도_걸려요(self):
        self.assertEqual(len(self.found("function a() {}\n", "/** a를 해요 */\nfunction a() {}\n")), 1)

    def test_원래_있던_주석은_조용해요(self):
        old = "// 오래된 설명\nconst a = 1;\n"
        self.assertEqual(self.found(old, "// 오래된 설명\nconst a = 2;\n"), [])

    def test_내용만_고친_주석은_조용해요(self):
        old = "// 옛 이름 foo를 불러요\nconst a = 1;\n"
        self.assertEqual(self.found(old, "// 새 이름 bar를 불러요\nconst a = 1;\n"), [])

    def test_주석을_고치면서_하나_더하면_더한_것만_걸려요(self):
        old = "// 옛 설명\nconst a = 1;\n"
        new = "// 고친 설명\n// 더한 설명\nconst a = 1;\n"
        self.assertEqual(self.found(old, new), [(4, "// 더한 설명")])

    def test_떨어진_곳에_더한_주석은_고친_주석_대신_걸려요(self):
        old = "// 설명\nconst a = 1;\n"
        new = "// 고친 설명\nconst a = 1;\n// 더한 설명\n"
        self.assertEqual(self.found(old, new), [(5, "// 더한 설명")])

    def test_그냥_두는_주석은_조용해요(self):
        new = "\n".join([
            "// given",
            "// when: 버튼을 눌러요",
            "// then",
            "// TODO: 캐시를 붙여요 - paul, 2026-12-05",
            "// oxlint-disable-next-line no-console",
            "// prettier-ignore",
            "// @ts-expect-error 타입 선언이 틀렸어요",
            "const a = 1;",
        ])
        self.assertEqual(self.found("const a = 1;\n", new), [])

    def test_서명_없는_TODO는_걸려요(self):
        self.assertEqual(len(self.found("", "// TODO: 나중에 고쳐요\nconst a = 1;\n")), 1)


class EditedOffsetsTests(unittest.TestCase):
    def test_replace_all이면_고친_곳을_모두_말해요(self):
        edit = {"old_string": "const a = 1;", "new_string": "// 설명\nconst a = 1;", "replace_all": True}
        original = HEADER + "const a = 1;\nconst a = 1;\n"
        file_text = HEADER + "// 설명\nconst a = 1;\n// 설명\nconst a = 1;\n"
        self.assertEqual(edited_offsets(edit, original, file_text), [2, 4])


class HookTests(unittest.TestCase):
    def run_hook(self, payload):
        return subprocess.run(
            [sys.executable, os.path.join(HERE, "flag_added_comments.py")],
            input=json.dumps(payload), capture_output=True, text=True,
        )

    def write(self, suffix, text):
        handle = tempfile.NamedTemporaryFile("w", suffix=suffix, delete=False, encoding="utf-8")
        handle.write(text)
        handle.close()
        self.addCleanup(os.remove, handle.name)
        return handle.name

    def test_Edit으로_주석이_늘면_2로_끝나고_줄_번호를_말해요(self):
        path = self.write(".ts", HEADER + "// 임시로 막아 둬요\nconst a = 1;\n")
        done = self.run_hook({"tool_name": "Edit", "tool_input": {
            "file_path": path, "old_string": "const a = 1;", "new_string": "// 임시로 막아 둬요\nconst a = 1;"}})
        self.assertEqual(done.returncode, 2)
        self.assertIn("새 주석 1줄(3행)", done.stderr)

    def test_Edit는_같은_글이_파일에_또_있어도_고친_곳만_말해요(self):
        original = HEADER + "// 설명\nconst a = 1;\nconst b = 2;\n"
        path = self.write(".ts", HEADER + "// 설명\nconst a = 1;\n// 설명\nconst a = 1;\n")
        done = self.run_hook({
            "tool_name": "Edit",
            "tool_input": {"file_path": path, "old_string": "const b = 2;", "new_string": "// 설명\nconst a = 1;"},
            "tool_response": {"originalFile": original},
        })
        self.assertEqual(done.returncode, 2)
        self.assertIn("새 주석 1줄(5행)", done.stderr)

    def test_Write로_새_파일을_쓰면_주석을_말해요(self):
        text = HEADER + "// 설명\nconst a = 1;\n"
        for suffix in (".ts", ".tsx"):
            path = self.write(suffix, text)
            done = self.run_hook({"tool_name": "Write", "tool_input": {"file_path": path, "content": text}})
            self.assertEqual(done.returncode, 2)
            self.assertIn("새 주석 1줄(3행)", done.stderr)

    def test_Write로_같은_내용을_다시_쓰면_조용해요(self):
        text = HEADER + "// 설명\nconst a = 1;\n"
        path = self.write(".ts", text)
        done = self.run_hook({
            "tool_name": "Write",
            "tool_input": {"file_path": path, "content": text},
            "tool_response": {"type": "update", "originalFile": text},
        })
        self.assertEqual((done.returncode, done.stderr), (0, ""))

    def test_Swift_파일이면_조용해요(self):
        path = self.write(".swift", "// 설명\n")
        done = self.run_hook({"tool_name": "Write", "tool_input": {"file_path": path, "content": "// 설명\n"}})
        self.assertEqual((done.returncode, done.stderr), (0, ""))

    def test_읽을_수_없는_입력이면_조용해요(self):
        done = subprocess.run([sys.executable, os.path.join(HERE, "flag_added_comments.py")],
                              input="{", capture_output=True, text=True)
        self.assertEqual((done.returncode, done.stderr), (0, ""))


if __name__ == "__main__":
    unittest.main()
