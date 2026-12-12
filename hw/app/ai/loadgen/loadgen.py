#!/usr/bin/env python3
"""Closed-loop Track A load generator for RoadCount c1/c2/c3.

All traffic goes through the local NGINX endpoint. A level lasts warmup +
duration seconds; in-flight requests started before its end are retained.
Every request (warm-up and errors included) is appended to
~/hw/results/serving/loadgen_raw.jsonl as soon as it finishes. `run` is
numbered automatically per (config, n) from the rows already in that file.
Run one config at a time after `cluster.sh up <config>`; the script checks
the NGINX profile in /lb/health so c1/c2/c3 cannot be mixed up.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import csv
import hashlib
import json
import math
import os
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

DEFAULT_LEVELS = (1, 2, 4, 8, 16, 32, 48, 64, 96, 128, 192, 256)
DEFAULT_URL = "http://127.0.0.1:8080/v1/detect"
SLO_P95_MS = 500.0
SLO_ERROR_PCT = 1.0
HW = Path(os.environ.get("HW_HOME", Path.home() / "hw")).expanduser()
DEFAULT_RAW = HW / "results" / "serving" / "loadgen_raw.jsonl"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def nonce_value(explicit: str | None, root: Path) -> str:
    value = explicit or os.environ.get("NONCE", "").strip()
    candidates = (root / "hw/nonce.txt", root.parent / "hw/nonce.txt", HW / "nonce.txt")
    if not value:
        value = next((p.read_text(encoding="utf-8").strip() for p in candidates if p.is_file()), "")
    if len(value) != 12 or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789" for c in value):
        raise ValueError("NONCE must be the assigned 12-character value (env NONCE or hw/nonce.txt)")
    return value


def ordered_items(manifest: Path, image_dir: Path, nonce: str) -> list[tuple[str, Path]]:
    with manifest.open(newline="", encoding="utf-8-sig") as source:
        rows = list(csv.DictReader(source))
    if not rows or "id" not in rows[0]:
        raise ValueError(f"{manifest} must contain an id column and at least one row")
    ids = [str(row["id"]).strip() for row in rows]
    if not all(ids) or len(ids) != len(set(ids)):
        raise ValueError("manifest ids must be non-empty and unique")
    order = sorted(ids, key=lambda item: hashlib.sha256(f"{nonce}:{item}".encode()).hexdigest())
    items = []
    for item in order:
        path = image_dir / item
        if not path.is_file():
            candidates = sorted(image_dir.glob(item + ".*")) if not Path(item).suffix else []
            if len(candidates) != 1:
                raise FileNotFoundError(f"image for manifest id {item!r} not found in {image_dir}")
            path = candidates[0]
        items.append((item, path))
    return items


def multipart_body(image: bytes, filename: str) -> tuple[bytes, str]:
    boundary = "roadcount-" + uuid.uuid4().hex
    safe_name = Path(filename).name.replace('"', "")
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{safe_name}\"\r\n"
            "Content-Type: application/octet-stream\r\n\r\n").encode() + image + f"\r\n--{boundary}--\r\n".encode()
    return body, f"multipart/form-data; boundary={boundary}"


def send_one(url: str, item_id: str, path: Path, api_key: str, timeout: float) -> dict[str, Any]:
    start = utc_now()
    request_id = upstream = first = end = error = None
    status = 0
    try:
        body, content_type = multipart_body(path.read_bytes(), path.name)
        req = Request(url, data=body, method="POST", headers={
            "Content-Type": content_type, "Authorization": f"Bearer {api_key}", "X-Item-Id": item_id,
        })
        try:
            response = urlopen(req, timeout=timeout)
        except HTTPError as exc:
            response = exc
        first = utc_now()
        status = int(response.status)
        request_id, upstream = response.headers.get("X-Request-Id"), response.headers.get("X-Upstream")
        payload = response.read()
        end = utc_now()
        if status != 200:
            error = f"HTTP {status}"
        else:
            try:
                parsed = json.loads(payload.decode("utf-8"))
                if not isinstance(parsed, dict) or not isinstance(parsed.get("answer"), dict):
                    error = "invalid response schema"
            except (UnicodeDecodeError, json.JSONDecodeError):
                error = "invalid JSON response"
    except (OSError, URLError, TimeoutError, ValueError) as exc:
        end = utc_now()
        error = f"{type(exc).__name__}: {exc}"
    return {"request_id": request_id, "x_upstream": upstream, "status": status, "error": error,
            "t_start": start, "t_first": first, "t_end": end}


def parse_timestamp(value: str) -> float:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()


def percentile(values: list[float], q: float) -> float | None:
    if not values:
        return None
    values = sorted(values)
    return values[max(0, math.ceil(q * len(values)) - 1)]


def is_success(row: dict[str, Any]) -> bool:
    return row.get("status") == 200 and row.get("error") is None


def existing_runs(path: Path) -> dict[tuple[str, int], int]:
    """Highest run number already recorded per (config, n), so a repeated level gets run = previous + 1."""
    runs: dict[tuple[str, int], int] = {}
    if path.is_file():
        with path.open(encoding="utf-8") as source:
            for line in source:
                try:
                    row = json.loads(line)
                    key = (str(row["config"]), int(row["n"]))
                    runs[key] = max(runs.get(key, 0), int(row.get("run") or 1))
                except (ValueError, KeyError, TypeError):
                    continue
    return runs


def check_profile(url: str, config: str) -> None:
    """Refuse to measure c1 while NGINX runs the c3 config (and so on)."""
    health = url.rsplit("/v1/", 1)[0] + "/lb/health"
    try:
        with urlopen(health, timeout=5) as response:
            profile = json.loads(response.read().decode("utf-8")).get("profile")
    except (OSError, ValueError):
        return  # no profile endpoint (e.g. mock stack): nothing to check
    if profile and profile != config:
        raise ValueError(f"NGINX on {health} runs profile {profile!r}, not {config!r}: run cluster.sh up {config}")


def run_level(*, config: str, n: int, run: int, items: list[tuple[str, Path]], url: str,
              api_key: str, timeout: float, warmup: float, duration: float, tag: str,
              sink: Any = None) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    started_iso = utc_now()
    started_mono = time.monotonic()
    # The counted window is computed from level_start as written (ms precision), exactly like hw_checker.
    started_wall = parse_timestamp(started_iso)
    window_start, window_end = started_wall + warmup, started_wall + warmup + duration
    window_end_mono = started_mono + warmup + duration
    rows: list[dict[str, Any]] = []
    lock = threading.Lock()

    def user_loop(user: int) -> None:
        j = 0
        while time.monotonic() < window_end_mono:
            item_id, image = items[(user + j) % len(items)]
            sample = send_one(url, item_id, image, api_key, timeout)
            row = {"tag": tag, **sample, "config": config, "n": n, "run": run,
                   "user": user, "item_id": item_id, "level_start": started_iso}
            with lock:
                rows.append(row)
                if sink is not None:  # written live, one line per finished request
                    sink.write(json.dumps(row, separators=(",", ":"), ensure_ascii=False) + "\n")
                    sink.flush()
            j += 1

    with concurrent.futures.ThreadPoolExecutor(max_workers=n) as pool:
        futures = [pool.submit(user_loop, user) for user in range(n)]
        concurrent.futures.wait(futures, timeout=max(0.0, window_end_mono - time.monotonic()))
        concurrent.futures.wait(futures)  # retain calls that began inside the measurement window
    counted = [r for r in rows if window_start <= parse_timestamp(r["t_start"]) < window_end]
    good = [r for r in counted if is_success(r)]
    failures = len(counted) - len(good)
    p95 = percentile([(parse_timestamp(r["t_end"]) - parse_timestamp(r["t_start"])) * 1000
                      for r in good if r.get("t_end")], .95)
    error_pct = failures * 100 / len(counted) if counted else 100.0
    passed = p95 is not None and p95 <= SLO_P95_MS and error_pct < SLO_ERROR_PCT
    summary = {"n": n, "run": run, "requests": len(counted), "errors": failures,
               "error_rate_pct": round(error_pct, 6), "throughput_rps": round(len(good) / duration, 6),
               "p95_ms": round(p95, 3) if p95 is not None else None, "pass": passed}
    print(f"{config} n={n}: requests={len(counted)} errors={failures} p95_ms={summary['p95_ms']} "
          f"throughput_rps={summary['throughput_rps']} pass={passed}", flush=True)
    return rows, summary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", choices=("c1", "c2", "c3"), required=True,
                        help="the config currently started with cluster.sh up <config>")
    parser.add_argument("--url", default=os.getenv("AI_BASE_URL", "http://127.0.0.1:8080").rstrip("/") + "/v1/detect")
    parser.add_argument("--api-key", default=os.getenv("AI_API_KEY", "hw-mock-key"))
    parser.add_argument("--manifest", type=Path, default=HW / "hidden_eval" / "manifest.csv")
    parser.add_argument("--images", type=Path, default=HW / "hidden_eval")
    parser.add_argument("--nonce")
    parser.add_argument("--tag", default=os.getenv("STUDENT_TAG", ""))
    parser.add_argument("--output", type=Path, default=DEFAULT_RAW)
    parser.add_argument("--levels", default=",".join(map(str, DEFAULT_LEVELS)))
    parser.add_argument("--warmup", type=float, default=10)
    parser.add_argument("--duration", type=float, default=60)
    parser.add_argument("--timeout", type=float, default=60)
    parser.add_argument("--run", type=int, default=None, help="default: next run number per (config, n)")
    args = parser.parse_args()
    try:
        if not args.tag:
            raise ValueError("set STUDENT_TAG (for example hw-2a-<nonce6>)")
        nonce = nonce_value(args.nonce, Path.cwd())
        items = ordered_items(args.manifest, args.images, nonce)
        levels = [int(x) for x in args.levels.split(",") if x.strip()]
        if not levels or any(n < 1 for n in levels) or args.duration <= 0 or args.warmup < 0:
            raise ValueError("levels must be positive, duration > 0, and warmup >= 0")
        configs = (args.config,)
        check_profile(args.url, args.config)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        runs = existing_runs(args.output)
        result: dict[str, Any] = {}
        with args.output.open("a", encoding="utf-8") as output:
            for config in configs:
                levels_summary, capacity, misses = [], 0, 0
                for n in levels:
                    run = args.run if args.run is not None else runs.get((config, n), 0) + 1
                    records, summary = run_level(config=config, n=n, run=run, items=items, url=args.url,
                        api_key=args.api_key, timeout=args.timeout, warmup=args.warmup,
                        duration=args.duration, tag=args.tag, sink=output)
                    levels_summary.append(summary)
                    if summary["pass"]:
                        capacity, misses = n, 0
                    else:
                        misses += 1
                        if misses >= 2:
                            break
                result[config] = {"capacity": capacity, "levels": levels_summary}
        print(json.dumps(result, indent=2), flush=True)
        return 0
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
