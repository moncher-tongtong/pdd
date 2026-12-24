"""앱 템플릿의 서버 패키지를 어디서나 받을 수 있는지 봐요. npm은 잠금 파일을 만든 컴퓨터의 레지스트리 주소를 적어요."""

import json
import unittest
from pathlib import Path

SERVER = Path(__file__).resolve().parents[2] / "template/swift/Server"


class ServerLockTests(unittest.TestCase):
    def test_패키지는_모두_공개_레지스트리에서_받아요(self):
        packages = json.loads((SERVER / "package-lock.json").read_text(encoding="utf-8"))["packages"]
        elsewhere = [
            path
            for path, package in packages.items()
            if path and not package["resolved"].startswith("https://registry.npmjs.org/")
        ]
        self.assertEqual(elsewhere, [])


if __name__ == "__main__":
    unittest.main()
