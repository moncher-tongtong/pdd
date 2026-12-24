"""테스트하던 앱이 꺼진 자리를 시스템이 남긴 기록에서 읽어 보여 줘요. xcsift는 그때 돌던 테스트의 이름만 알려 줘요."""

import json
import time
from pathlib import Path

REPORTS = Path.home() / "Library/Logs/DiagnosticReports"
FRAMES = 40


def places(report: Path) -> list[str]:
    body = json.loads(report.read_text().split("\n", 1)[1])
    images = [image.get("name", "?") for image in body["usedImages"]]
    crashed = next(thread for thread in body["threads"] if thread.get("triggered"))
    frames = body.get("lastExceptionBacktrace") or crashed["frames"]
    said = [line for lines in body.get("asi", {}).values() for line in lines]
    return said + [f"  {images[frame['imageIndex']]}  {frame.get('symbol', '?')}" for frame in frames[:FRAMES]]


# 기록은 앱이 꺼지고 조금 뒤에 생겨요.
for _ in range(20):
    reports = sorted(REPORTS.glob("Nod-*.ips"))
    if reports:
        break
    time.sleep(1)
for report in reports:
    print(report.name, *places(report), sep="\n")
