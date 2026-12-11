#!/usr/bin/env python3
"""Run the Track A 90-second c3 failover exercise.

At t=30s, --stop-command must stop all GPU 1 (82xx) workers. An optional
--restart-command is called only after the 90-second observation window.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import math
import os
import shlex
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from loadgen import DEFAULT_URL, nonce_value, ordered_items, send_one


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--capacity", type=int, required=True, help="measured c3 capacity; Nf=floor(capacity*0.5), minimum 1")
    p.add_argument("--url", default=os.getenv("AI_BASE_URL", "http://127.0.0.1:8080").rstrip("/") + "/v1/detect")
    p.add_argument("--api-key", default=os.getenv("AI_API_KEY", "hw-mock-key"))
    p.add_argument("--manifest", type=Path, default=Path("hidden_eval/manifest.csv"))
    p.add_argument("--images", type=Path, default=Path("hidden_eval"))
    p.add_argument("--nonce")
    p.add_argument("--tag", default=os.getenv("STUDENT_TAG", ""))
    p.add_argument("--timeout", type=float, default=60)
    p.add_argument("--stop-command", required=True, help="shell-like command stopping GPU 1 workers; runs at t=30s")
    p.add_argument("--restart-command", help="optional command to restore workers after t=90s")
    p.add_argument("--timeline", type=Path, default=Path("results/serving/failover_timeline.json"))
    p.add_argument("--output", type=Path, default=Path("results/serving/loadgen_raw.jsonl"))
    args = p.parse_args()
    try:
        if args.capacity < 0 or not args.tag:
            raise ValueError("capacity must be >= 0 and STUDENT_TAG must be set")
        items = ordered_items(args.manifest, args.images, nonce_value(args.nonce, Path.cwd()))
        n_users = max(1, math.floor(args.capacity * .5))
        records: list[dict[str, Any]] = []
        lock = threading.Lock()
        t0 = time.monotonic()
        t0_utc = utc_now()

        def user_loop(user: int) -> None:
            j = 0
            while time.monotonic() - t0 < 90:
                item_id, image = items[(user + j) % len(items)]
                sample = send_one(args.url, item_id, image, args.api_key, args.timeout)
                with lock:
                    records.append({"tag": args.tag, **sample, "config": "failover", "n": n_users,
                                    "run": 1, "user": user, "item_id": item_id, "level_start": t0_utc})
                j += 1

        stop_info: dict[str, Any] = {}
        with concurrent.futures.ThreadPoolExecutor(max_workers=n_users) as pool:
            futures = [pool.submit(user_loop, u) for u in range(n_users)]
            delay = max(0.0, 30 - (time.monotonic() - t0))
            time.sleep(delay)
            stop_utc = utc_now()
            completed = subprocess.run(shlex.split(args.stop_command), check=False, capture_output=True, text=True)
            stop_info = {"returncode": completed.returncode, "stdout": completed.stdout[-2000:],
                         "stderr": completed.stderr[-2000:]}
            time.sleep(max(0.0, 90 - (time.monotonic() - t0)))
            concurrent.futures.wait(futures, timeout=args.timeout + 2)
        restart_utc = None
        if args.restart_command:
            subprocess.run(shlex.split(args.restart_command), check=False)
            restart_utc = utc_now()

        def elapsed(row: dict[str, Any]) -> float:
            from loadgen import parse_timestamp
            return parse_timestamp(row["t_start"]) - datetime.fromisoformat(t0_utc.replace("Z", "+00:00")).timestamp()

        counted = [r for r in records if 0 <= elapsed(r) < 90]
        windows = ((0, 30), (30, 40), (40, 90))
        errors = [sum(not (r["status"] == 200 and r["error"] is None)
                      for r in counted if low <= elapsed(r) < high) for low, high in windows]
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open("a", encoding="utf-8") as f:
            for row in records:
                f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
        timeline = {"tag": args.tag, "t0_utc": t0_utc, "stop_utc": stop_utc,
                    "restart_utc": restart_utc, "stopped_upstreams": ["82xx"], "n_users": n_users,
                    "stop_command_result": stop_info,
                    "errors_0_30": errors[0], "errors_30_40": errors[1],
                    "errors_40_90": errors[2], "pass": errors[2] == 0}
        args.timeline.parent.mkdir(parents=True, exist_ok=True)
        args.timeline.write_text(json.dumps(timeline, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(timeline, indent=2))
        return 0 if stop_info["returncode"] == 0 and errors[2] == 0 else 1
    except (OSError, ValueError) as exc:
        print(f"failover: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
