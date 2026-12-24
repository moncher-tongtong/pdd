"""앱 저장소에 깔리는 글이 앱의 폴더를 읽는 것을 서버라고 부르지 않는지 봐요.

앱의 폴더와 그 안의 설정은 프로젝트에 이은 Mac의 Nod가 읽어요. 서버가 읽는다고 적으면 엉뚱한 Mac에 설정하게 돼요.
"""

import unittest
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[2]
SHIPPED = ["plugins/swift", "template/swift"]
WRONG_NAMES = ["맵 서버", "PDD 서버", "PDD 맥앱"]


class ShippedNameTests(unittest.TestCase):
    def test_이은_Mac의_Nod가_하는_일을_서버가_한다고_적지_않아요(self):
        found = [
            f"{path.relative_to(REPOSITORY)}: {name}"
            for folder in SHIPPED
            for path in sorted((REPOSITORY / folder).rglob("*"))
            if path.is_file()
            for name in WRONG_NAMES
            if name in path.read_text(encoding="utf-8", errors="ignore")
        ]
        self.assertEqual(found, [])


if __name__ == "__main__":
    unittest.main()
