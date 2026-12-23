#!/usr/bin/env python3
"""Swift 파일을 고친 직후 이번 편집으로 늘어난 `//`, `/*` 주석을 알려 줘요.

PostToolUse(Edit, Write) 훅이에요. 막지 않고 exit 2와 stderr로 되먹여요. 문서 주석은 알리지 않아요.
Xcode에 든 Python 3.9에서도 돌아야 해요.
"""
import difflib
import json
import os
import re
import sys
from collections import Counter

ALLOWED = re.compile(r"//\s*(MARK:|swift(lint|format):|(given|when|then)\b)", re.IGNORECASE)


def comments(lines):
    """줄 앞에서 시작하는 주석을 {줄 자리: 글}로 돌려줘요. 파일 헤더와 여러 줄 문자열 안은 빼요."""
    found = {}
    in_header, in_string, in_block = True, False, False
    for index, line in enumerate(lines):
        text = line.strip()
        if in_block:
            in_block = "*/" not in text
        elif in_string:
            in_string = text.count('"""') % 2 == 0
        elif text.startswith(("//", "/*")):
            in_block = text.startswith("/*") and "*/" not in text
            if not (in_header or text.startswith(("///", "/**")) or ALLOWED.match(text)):
                found[index] = text
        elif text:
            in_header = False
            in_string = text.count('"""') % 2 == 1
    return found


def added_comments(old_text, new_text):
    """new_text에서 늘어난 주석의 줄 번호예요. 옮긴 주석과 글만 고친 주석은 늘어난 것이 아니에요."""
    old_lines, new_lines = old_text.splitlines(), new_text.splitlines()
    old, new = comments(old_lines), comments(new_lines)
    gone = Counter(old.values()) - Counter(new.values())
    fresh = Counter(new.values()) - Counter(old.values())

    def take(found, span, left):
        taken = []
        for index in span:
            if left[found.get(index)] > 0:
                left[found[index]] -= 1
                taken.append(index)
        return taken

    added = []
    matcher = difflib.SequenceMatcher(a=old_lines, b=new_lines, autojunk=False)
    for tag, old_start, old_end, new_start, new_end in matcher.get_opcodes():
        if tag != "equal":
            reworded = len(take(old, range(old_start, old_end), gone))
            added += take(new, range(new_start, new_end), fresh)[reworded:]
    return [index + 1 for index in added]


def main():
    try:
        payload = json.load(sys.stdin)
        path = payload["tool_input"]["file_path"]
        if not path.endswith(".swift"):
            return 0
        if not os.path.isfile(os.path.join(os.environ["CLAUDE_PROJECT_DIR"], "product", "map.json")):
            return 0
        response = payload["tool_response"]
        original = "" if response.get("type") == "create" else response["originalFile"]
        with open(path, encoding="utf-8") as file:
            added = added_comments(original, file.read())
    except Exception:
        return 0
    if not added:
        return 0
    lines = ", ".join(f"{number}행" for number in added)
    print(
        f"이번 편집으로 주석이 {len(added)}줄 늘었어요({lines}). "
        "코드를 풀어 말하거나 임시방편을 설명하는 주석이면 지우고 이름이나 코드로 말해요. "
        "코드만 봐서는 모를 까닭이나 조건을 적은 주석이면 그대로 둬요.",
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
