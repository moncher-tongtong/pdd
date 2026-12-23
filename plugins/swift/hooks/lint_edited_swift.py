#!/usr/bin/env python3
"""Swift 파일을 고친 직후 이번 편집이 바꾼 줄의 SwiftLint 위반을 알려 줘요.

PostToolUse(Edit, Write) 훅이에요. 막지 않고 exit 2와 stderr로 되먹여요. 바꾸지 않은 줄의 위반은
`mise run lint`가 잡아요.
"""
import difflib
import json
import os
import subprocess
import sys

from swift_edit import read_swift_edit

SHOWN = 10


def changed_lines(old_text, new_text):
    matcher = difflib.SequenceMatcher(a=old_text.splitlines(), b=new_text.splitlines(), autojunk=False)
    return {
        index + 1
        for tag, _, _, start, end in matcher.get_opcodes()
        if tag != "equal"
        for index in range(start, end)
    }


def violations(path):
    """앱의 설정과 앱이 고정한 SwiftLint로 봐요. 둘 중 하나가 없으면 빈 목록이에요."""
    root = os.environ["CLAUDE_PROJECT_DIR"]
    if not os.path.isfile(os.path.join(root, ".swiftlint.yml")):
        return []
    try:
        done = subprocess.run(
            ["mise", "exec", "--", "swiftlint", "lint", "--quiet", "--force-exclude", "--reporter", "json", path],
            cwd=root, capture_output=True, text=True, timeout=30,
            env={**os.environ, "MISE_EXEC_AUTO_INSTALL": "0"},
        )
        return json.loads(done.stdout)
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return []


def main():
    edit = read_swift_edit()
    if not edit:
        return 0
    path, original, text = edit
    changed = changed_lines(original, text)
    found = [violation for violation in violations(path) if violation["line"] in changed]
    if not found:
        return 0
    print(f"이번에 고친 줄에서 SwiftLint 위반을 {len(found)}건 찾았어요. 이 파일을 마치기 전에 고쳐요.", file=sys.stderr)
    for violation in found[:SHOWN]:
        print(f"{violation['line']}행 {violation['rule_id']}: {violation['reason']}", file=sys.stderr)
    if len(found) > SHOWN:
        print("나머지는 mise run lint로 봐요.", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
