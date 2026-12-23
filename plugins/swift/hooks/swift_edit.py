"""PostToolUse(Edit, Write) 훅이 함께 쓰는 입력 읽기예요. Xcode에 든 Python 3.9에서도 돌아야 해요."""
import json
import os
import sys


def read_swift_edit():
    """PDD 앱의 Swift 파일을 고친 편집이면 (경로, 고치기 전 글, 고친 뒤 글)을 돌려줘요. 아니면 None이에요."""
    try:
        payload = json.load(sys.stdin)
        path = payload["tool_input"]["file_path"]
        if not path.endswith(".swift"):
            return None
        if not os.path.isfile(os.path.join(os.environ["CLAUDE_PROJECT_DIR"], "product", "map.json")):
            return None
        response = payload["tool_response"]
        original = "" if response.get("type") == "create" else response["originalFile"]
        if original is None:
            return None
        with open(path, encoding="utf-8") as file:
            return path, original, file.read()
    except (KeyError, OSError, ValueError):
        return None
