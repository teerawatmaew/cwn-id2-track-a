#!/usr/bin/env python3
"""Small, dependency-free live dashboard for RoadCount training.

Run from the app directory with ``python dashboard/server.py``. Paths and
instance metadata can be supplied through environment variables; no secrets
are read or returned by this service.
"""
from __future__ import annotations

import csv
import json
import os
import subprocess
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

APP = Path(__file__).resolve().parents[1]
HW = Path(os.environ.get("HW_HOME", Path.home() / "hw")).expanduser()
OUT = Path(os.environ.get("TRAIN_RESULTS", HW / "results" / "train")).expanduser()
QUALITY = Path(os.environ.get("QUALITY_RESULTS", HW / "results" / "quality")).expanduser()
EVIDENCE = Path(os.environ.get("EVIDENCE_REPO", Path.home() / "evidence")).expanduser()
HOST = os.environ.get("DASHBOARD_HOST", "127.0.0.1")
PORT = int(os.environ.get("DASHBOARD_PORT", "8765"))
INDEX = Path(__file__).with_name("index.html")


def tail_csv(path: Path, limit: int = 500) -> list[dict[str, str]]:
    try:
        with path.open(newline="", encoding="utf-8") as fh:
            rows = csv.DictReader(fh)
            result: list[dict[str, str]] = []
            for row in rows:
                result.append({str(k): str(v or "") for k, v in row.items() if k})
            return result[-limit:]
    except (OSError, csv.Error, UnicodeError):
        return []


def gpu_status() -> dict[str, Any]:
    query = "index,name,utilization.gpu,memory.used,memory.total"
    try:
        proc = subprocess.run(
            ["nvidia-smi", f"--query-gpu={query}", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=3, check=False,
        )
        if proc.returncode:
            return {"available": False, "error": "nvidia-smi unavailable", "gpus": []}
        gpus = []
        for line in proc.stdout.splitlines():
            cols = [part.strip() for part in line.split(",", 4)]
            if len(cols) != 5:
                continue
            try:
                gpus.append({"index": int(cols[0]), "name": cols[1], "util_pct": int(cols[2]),
                             "memory_used_mb": int(cols[3]), "memory_total_mb": int(cols[4])})
            except ValueError:
                continue
        return {"available": True, "gpus": gpus[:2]}
    except (OSError, subprocess.TimeoutExpired):
        return {"available": False, "error": "nvidia-smi unavailable", "gpus": []}


def manifest_total() -> int:
    expected = int(os.environ.get("EVAL_TOTAL", "0") or 0)
    if expected:
        return expected
    for path in (HW / "hidden_eval" / "manifest.csv", QUALITY / "manifest.csv"):
        try:
            with path.open(newline="", encoding="utf-8-sig") as fh:
                return sum(1 for row in csv.DictReader(fh) if row.get("id"))
        except OSError:
            continue
    return 0


def file_progress(path: Path) -> dict[str, Any]:
    done = errors = 0
    per_upstream: dict[str, int] = {}
    try:
        with path.open(encoding="utf-8") as fh:
            for line in fh:
                if not line.strip():
                    continue
                done += 1
                try:
                    obj = json.loads(line)
                except json.JSONDecodeError:
                    errors += 1
                    continue
                if obj.get("error") or obj.get("answer") is None:
                    errors += 1
                upstream = obj.get("x_upstream")
                if upstream and obj.get("answer") is not None:
                    per_upstream[upstream] = per_upstream.get(upstream, 0) + 1
    except OSError:
        pass
    return {"name": path.name, "done": done, "errors": errors, "per_upstream": per_upstream}


def eval_progress() -> dict[str, Any]:
    """Panel 4: answered / total · errors · answers per upstream for both hidden-eval files."""
    files = [file_progress(QUALITY / name) for name in ("baseline_predictions.jsonl", "predictions.jsonl")]
    return {"total": manifest_total(), "files": files}


def read_phase() -> str:
    try:
        return (HW / "PHASE").read_text(encoding="utf-8").strip().lower() or "unknown"
    except OSError:
        return os.environ.get("PHASE", "unknown").strip().lower()


def read_nonce() -> str:
    nonce = os.environ.get("NONCE", "").strip()
    for path in (HW / "nonce.txt", APP / "hw" / "nonce.txt"):
        if not nonce and path.is_file():
            nonce = path.read_text(encoding="utf-8").strip()
    return nonce


def evidence_sha() -> str:
    try:
        proc = subprocess.run(["git", "-C", str(EVIDENCE), "rev-parse", "--short", "HEAD"],
                              capture_output=True, text=True, timeout=3, check=False)
        return proc.stdout.strip() if proc.returncode == 0 else "—"
    except (OSError, subprocess.TimeoutExpired):
        return "—"


def snapshot() -> dict[str, Any]:
    train = tail_csv(Path(os.environ.get("TRAIN_LOG_CSV", OUT / "train-log.csv")))
    val = tail_csv(Path(os.environ.get("VAL_LOG_CSV", OUT / "val-log.csv")))
    latest_train, latest_val = (train[-1] if train else {}), (val[-1] if val else {})
    nonce = read_nonce()
    tag = os.environ.get("STUDENT_TAG", "").strip()
    if not tag:
        tag = f"hw-2a-{nonce[:6]}" if nonce else "STUDENT_TAG not set"
    return {
        "updated_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "tag": tag,
        "nonce": nonce,
        "evidence_sha": evidence_sha(),
        "phase": read_phase(),
        "train": train,
        "validation": val,
        "latest": {"step": latest_train.get("step", "—"), "epoch": latest_val.get("epoch", latest_train.get("epoch", "—")),
                   "train_loss": latest_train.get("train_loss", "—"), "val_loss": latest_val.get("val_loss", "—"),
                   "map": latest_val.get("val_metric", "—")},
        "gpus": gpu_status(),
        "eval": eval_progress(),
        "instance": {"label": os.environ.get("INSTANCE_LABEL", "Vast.ai instance"),
                     "gpu_count": os.environ.get("INSTANCE_GPU_COUNT", "2"),
                     "uptime": os.environ.get("INSTANCE_UPTIME", "See Vast.ai Instances"),
                     "hourly_rate": os.environ.get("INSTANCE_HOURLY_RATE", "See Vast.ai Instances")},
    }


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802
        route = urlparse(self.path).path
        if route == "/api/live":
            body = json.dumps(snapshot(), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if route not in ("/", "/index.html"):
            self.send_error(404)
            return
        try:
            body = INDEX.read_bytes()
        except OSError:
            self.send_error(500, "dashboard/index.html missing")
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[{self.log_date_time_string()}] {fmt % args}")


if __name__ == "__main__":
    print(f"RoadCount dashboard: http://{HOST}:{PORT} · results={OUT}", flush=True)
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever(poll_interval=0.5)
