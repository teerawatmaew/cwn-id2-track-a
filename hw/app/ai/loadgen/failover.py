#!/usr/bin/env python3
"""Run the Track A 90-second c3 failover exercise.

N_f = max(1, floor(c3 capacity x 0.5)) closed-loop users for 90 s (no warm-up).
At t=30 s --stop-command (default: cluster.sh stop-gpu1) SIGKILLs every GPU 1
(82xx) worker; --restart-command (default: cluster.sh start-gpu1) runs only
after the 90 s window. Every request is appended live to loadgen_raw.jsonl
(config "failover"); failover_timeline.json is written at the end.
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

import re

from loadgen import DEFAULT_RAW, DEFAULT_URL, HW, existing_runs, nonce_value, ordered_items, send_one

CLUSTER = Path(__file__).resolve().parents[1] / "serve" / "cluster.sh"


def gpu1_upstreams(conf: Path) -> list[str]:
    """GPU 1 addresses in the NGINX config that is running (results/serving/nginx.conf)."""
    try:
        text = conf.read_text(encoding="utf-8")
    except OSError:
        return []
    return sorted(set(re.findall(r"\bserver\s+(127\.0\.0\.1:82\d\d)\b", text)))


def capacity_from_summary(path: Path) -> int | None:
    try:
        return int(json.loads(path.read_text(encoding="utf-8"))["c3"]["capacity"])
    except (OSError, KeyError, TypeError, ValueError):
        return None


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--capacity", type=int, default=None,
                   help="measured c3 capacity (default: c3.capacity in summary.json); Nf=max(1, floor(capacity*0.5))")
    p.add_argument("--summary", type=Path, default=HW / "results" / "serving" / "summary.json")
    p.add_argument("--url", default=os.getenv("AI_BASE_URL", "http://127.0.0.1:8080").rstrip("/") + "/v1/detect")
    p.add_argument("--api-key", default=os.getenv("AI_API_KEY", "hw-mock-key"))
    p.add_argument("--manifest", type=Path, default=HW / "hidden_eval" / "manifest.csv")
    p.add_argument("--images", type=Path, default=HW / "hidden_eval")
    p.add_argument("--nonce")
    p.add_argument("--tag", default=os.getenv("STUDENT_TAG", ""))
    p.add_argument("--timeout", type=float, default=60)
    p.add_argument("--stop-command", default=f"bash {CLUSTER} stop-gpu1",
                   help="command stopping ALL GPU 1 (82xx) workers; runs at t=30s")
    p.add_argument("--restart-command", default=f"bash {CLUSTER} start-gpu1",
                   help="command restoring the GPU 1 workers after t=90s ('' = do not restart)")
    p.add_argument("--nginx-conf", type=Path, default=HW / "results" / "serving" / "nginx.conf",
                   help="running c3 config, read for the stopped GPU 1 addresses")
    p.add_argument("--stop-at", type=float, default=30.0, help="seconds after t0 (spec: 30)")
    p.add_argument("--duration", type=float, default=90.0, help="seconds (spec: 90)")
    p.add_argument("--start-at", default=None,
                   help="UTC ISO time (e.g. 2026-12-17T10:00:00Z) to use as t0: wait until then, so the "
                        "gpu-failover.gif recorder on our machine (same --t0) films seconds 25-45")
    p.add_argument("--timeline", type=Path, default=HW / "results" / "serving" / "failover_timeline.json")
    p.add_argument("--output", type=Path, default=DEFAULT_RAW)
    args = p.parse_args()
    try:
        if args.capacity is None:
            args.capacity = capacity_from_summary(args.summary)
        if args.capacity is None or args.capacity < 0 or not args.tag:
            raise ValueError("need --capacity (or c3.capacity in summary.json) and STUDENT_TAG")
        if args.timeline.exists():
            raise ValueError(f"{args.timeline} exists: the failover test is run once (hw_checker uses run 1)")
        items = ordered_items(args.manifest, args.images, nonce_value(args.nonce, Path.cwd()))
        n_users = max(1, math.floor(args.capacity * .5))
        stopped_upstreams = gpu1_upstreams(args.nginx_conf)
        if not stopped_upstreams:
            raise ValueError(f"no 127.0.0.1:82xx upstream in {args.nginx_conf}: start c3 with cluster.sh up c3")
        run = existing_runs(args.output).get(("failover", n_users), 0) + 1
        records: list[dict[str, Any]] = []
        lock = threading.Lock()
        args.output.parent.mkdir(parents=True, exist_ok=True)
        sink = args.output.open("a", encoding="utf-8")
        if args.start_at:
            start_at = datetime.fromisoformat(args.start_at.replace("Z", "+00:00")).timestamp()
            wait = start_at - time.time()
            if wait < 0:
                raise ValueError(f"--start-at {args.start_at} is in the past")
            print(f"[failover] waiting {wait:.1f} s for t0 {args.start_at}", flush=True)
            time.sleep(wait)
        t0_utc = utc_now()
        t0 = time.monotonic()

        def user_loop(user: int) -> None:
            j = 0
            while time.monotonic() - t0 < args.duration:
                item_id, image = items[(user + j) % len(items)]
                sample = send_one(args.url, item_id, image, args.api_key, args.timeout)
                row = {"tag": args.tag, **sample, "config": "failover", "n": n_users,
                       "run": run, "user": user, "item_id": item_id, "level_start": t0_utc}
                with lock:
                    records.append(row)
                    sink.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
                    sink.flush()
                j += 1

        stop_info: dict[str, Any] = {}
        with concurrent.futures.ThreadPoolExecutor(max_workers=n_users) as pool:
            futures = [pool.submit(user_loop, u) for u in range(n_users)]
            delay = max(0.0, args.stop_at - (time.monotonic() - t0))
            time.sleep(delay)
            stop_utc = utc_now()
            completed = subprocess.run(shlex.split(args.stop_command), check=False, capture_output=True, text=True)
            stop_info = {"returncode": completed.returncode, "stdout": completed.stdout[-2000:],
                         "stderr": completed.stderr[-2000:]}
            print(f"[failover] stop at {stop_utc}: {completed.stdout.strip()} {completed.stderr.strip()}", flush=True)
            time.sleep(max(0.0, args.duration - (time.monotonic() - t0)))
            concurrent.futures.wait(futures)  # requests started before 90 s finish (timeout 60 s each)
        sink.close()
        restart_utc = None
        if args.restart_command:
            restart_utc = utc_now()
            subprocess.run(shlex.split(args.restart_command), check=False)

        from loadgen import parse_timestamp
        from summarize import failover_window
        base = datetime.fromisoformat(t0_utc.replace("Z", "+00:00")).timestamp()
        stop_s = parse_timestamp(stop_utc) - base
        errors = [0, 0, 0]  # in flight at the stop -> [30,40) (spec, 15 Dec 2569)
        for r in records:
            if not (r["status"] == 200 and r["error"] is None):
                w = failover_window(r, base, stop_s, parse_timestamp)
                if w >= 0:
                    errors[w] += 1
        timeline = {"tag": args.tag, "t0_utc": t0_utc, "stop_utc": stop_utc,
                    "restart_utc": restart_utc, "stopped_upstreams": stopped_upstreams, "n_users": n_users,
                    "stop_offset_s": round((datetime.fromisoformat(stop_utc.replace("Z", "+00:00"))
                                            - datetime.fromisoformat(t0_utc.replace("Z", "+00:00"))).total_seconds(), 3),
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
