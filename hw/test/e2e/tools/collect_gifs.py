#!/usr/bin/env python3
"""Convert test videos from Playwright JSON results into constrained evidence GIFs."""
import json
import re
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[3]
results_file = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "test/e2e/results/results.json"
if not results_file.is_absolute():
    results_file = (Path.cwd() / results_file).resolve()
destination = root / "evidence/gif"
converter = root / "test/e2e/tools/to_gif.sh"
report = json.loads(results_file.read_text(encoding="utf-8"))
videos: dict[str, Path] = {}

def walk(suites):
    for suite in suites:
        for spec in suite.get("specs", []):
            title = spec.get("title", "")
            match = re.match(r"^(TC-[A-Z0-9-]+)", title)
            if not match:
                continue
            test_id = match.group(1)
            for test in spec.get("tests", []):
                for result in test.get("results", []):
                    for attachment in result.get("attachments", []):
                        if attachment.get("name") == "video" and attachment.get("path"):
                            videos[test_id] = Path(attachment["path"])
        walk(suite.get("suites", []))

walk(report.get("suites", []))
destination.mkdir(parents=True, exist_ok=True)
rows = []
for test_id, video in sorted(videos.items()):
    if not video.is_absolute():
        video = (results_file.parent / video).resolve()
    gif = destination / f"{test_id}.gif"
    subprocess.run([str(converter), str(video), str(gif)], check=True)
    size = gif.stat().st_size
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(gif),
    ], text=True)
    duration = float(probe.strip())
    rows.append((test_id, size, duration))

print("TC | bytes | seconds")
for test_id, size, duration in rows:
    print(f"{test_id} | {size:,} | {duration:.2f}")
total = sum(size for _, size, _ in rows)
print(f"TOTAL | {total:,} bytes | {len(rows)} GIFs")
if any(size >= 3_000_000 or duration > 20 for _, size, duration in rows):
    raise SystemExit("An individual GIF exceeds its size or duration limit")
if total > 90_000_000:
    raise SystemExit("Combined GIFs exceed 90 MB")
