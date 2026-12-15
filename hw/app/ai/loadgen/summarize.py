#!/usr/bin/env python3
"""Recompute Track A summary metrics from loadgen_raw.jsonl only (hw_checker definitions).

Counted requests of a level: t_start in [level_start + 10 s, level_start + 70 s). Error = status != 200
or error set. p95 = nearest rank on counted successful latency_ms = t_end - t_start. throughput =
counted successes / 60. capacity = highest n of run 1 that passed. Every run is listed; hw_checker
uses run 1. Failover: run 1 rows, errors by t_start - level_start in [0,30) [30,40) [40,90); a request
that started before the stop but had not ended at the stop counts in [30,40) (spec, 15 Dec 2569).
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from collections import defaultdict
import os
from datetime import datetime
from pathlib import Path
from typing import Any

SERVING = Path(os.environ.get("HW_HOME", Path.home() / "hw")).expanduser() / "results" / "serving"


def epoch(value: str) -> float:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()


def percentile(values: list[float], q: float) -> float | None:
    if not values:
        return None
    values.sort()
    return values[max(0, math.ceil(q * len(values)) - 1)]


def success(row: dict[str, Any]) -> bool:
    return row.get("status") == 200 and row.get("error") is None


def failover_window(row: dict[str, Any], t0: float, stop_s: float, epoch) -> int:
    """0 = [0,30) · 1 = [30,40) · 2 = [40,90) by t_start; in flight at the stop -> [30,40). -1 = outside."""
    start = epoch(row["t_start"]) - t0
    end = epoch(row["t_end"]) - t0 if row.get("t_end") else None
    if start < 0 or start >= 90:
        return -1
    if start < 30 and (end is None or end > stop_s):
        return 1
    return 0 if start < 30 else 1 if start < 40 else 2


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("raw", type=Path, nargs="?", default=SERVING / "loadgen_raw.jsonl")
    p.add_argument("--output", type=Path, default=SERVING / "summary.json")
    p.add_argument("--timeline", type=Path, default=SERVING / "failover_timeline.json")
    p.add_argument("--slo-p95-ms", type=float, default=500.0)
    p.add_argument("--slo-error-pct", type=float, default=1.0)
    p.add_argument("--duration", type=float, default=60.0)
    p.add_argument("--warmup", type=float, default=10.0)
    args = p.parse_args()
    try:
        rows = [json.loads(line) for line in args.raw.read_text(encoding="utf-8").splitlines() if line.strip()]
        levels: dict[tuple[str, int, int], list[dict[str, Any]]] = defaultdict(list)
        fail_rows = []
        for row in rows:
            if row.get("config") == "failover":
                fail_rows.append(row)
            elif row.get("config") in ("c1", "c2", "c3"):
                levels[(row["config"], int(row["n"]), int(row.get("run", 1)))].append(row)

        tags = sorted({str(r.get("tag")) for r in rows if r.get("tag")})
        summary: dict[str, Any] = {"tag": tags[0] if len(tags) == 1 else tags,
                                   "slo": {"p95_ms": args.slo_p95_ms, "error_rate_pct_lt": args.slo_error_pct,
                                           "percentile": "nearest-rank xs[ceil(q*len)-1]",
                                           "warmup_s": args.warmup, "measure_s": args.duration, "timeout_s": 60.0},
                                   "track": "A"}
        for config in ("c1", "c2", "c3"):
            level_summaries = []
            for (cfg, n, run), samples in sorted(levels.items(), key=lambda x: (x[0][1], x[0][2])):
                if cfg != config:
                    continue
                start = epoch(samples[0]["level_start"])
                counted = [r for r in samples if start + args.warmup <= epoch(r["t_start"]) < start + args.warmup + args.duration]
                good = [r for r in counted if success(r)]
                errors = len(counted) - len(good)
                latency = [(epoch(r["t_end"]) - epoch(r["t_start"])) * 1000 for r in good if r.get("t_end")]
                p95 = percentile(latency, .95)
                rate = errors * 100.0 / len(counted) if counted else 100.0
                passed = p95 is not None and p95 <= args.slo_p95_ms and rate < args.slo_error_pct
                level_summaries.append({"n": n, "run": run, "level_start": samples[0]["level_start"],
                    "requests": len(counted), "errors": errors,
                    "error_rate_pct": round(rate, 6), "throughput_rps": round(len(good) / args.duration, 6),
                    "p95_ms": round(p95, 3) if p95 is not None else None, "pass": passed})
            capacity = max((x["n"] for x in level_summaries if x["pass"] and x["run"] == 1), default=0)
            summary[config] = {"capacity": capacity, "levels": level_summaries}

        failover: dict[str, Any] = {"n_users": 0, "errors_0_30": 0, "errors_30_40": 0,
                                    "errors_40_90": 0, "pass": False}
        first = [r for r in fail_rows if int(r.get("run", 1)) == 1]
        if first:
            t0 = epoch(first[0]["level_start"])  # = t0_utc of failover_timeline.json
            if args.timeline.is_file():
                timeline = json.loads(args.timeline.read_text(encoding="utf-8"))
                if timeline.get("t0_utc") != first[0]["level_start"]:
                    print("summarize: warning: failover_timeline.json t0_utc differs from run 1 level_start",
                          file=sys.stderr)
            stop_s = 30.0
            if args.timeline.is_file():
                stop_s = float(timeline.get("stop_offset_s") or 30.0)
            values = [0, 0, 0]
            for r in first:
                if not success(r):
                    values[failover_window(r, t0, stop_s, epoch)] += 1
            failover = {"n_users": int(first[0]["n"]), "requests": len(first), "errors_0_30": values[0],
                        "errors_30_40": values[1], "errors_40_90": values[2], "pass": values[2] == 0}
        summary["failover"] = failover
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return 0
    except (OSError, KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
        print(f"summarize: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
