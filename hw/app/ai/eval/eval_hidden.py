#!/usr/bin/env python3
"""Evaluate every hidden image through NGINX with four concurrent requests.

One request per item in ORDER (sha256(nonce:id)), 4 in flight, no retries. Rows are written
live to ~/hw/results/quality/{baseline_predictions,predictions}.jsonl in ORDER as they complete.
A timeout / connection error is recorded with status 0, answer null and the error text.
The Baseline goes through the same NGINX and workers with header X-Model: baseline.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import csv
import hashlib
import json
import os
import shutil
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


HW = Path(os.getenv("HW_HOME", Path.home() / "hw")).expanduser()


def get_nonce(explicit: str | None, root: Path) -> str:
    nonce = explicit or os.getenv("NONCE", "").strip()
    if not nonce:
        for candidate in (root / "hw/nonce.txt", root.parent / "hw/nonce.txt", HW / "nonce.txt"):
            if candidate.is_file():
                nonce = candidate.read_text(encoding="utf-8").strip()
                break
    if len(nonce) != 12 or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789" for c in nonce):
        raise ValueError("Set the assigned 12-character NONCE or provide hw/nonce.txt")
    return nonce


def load_order(manifest: Path, images: Path, nonce: str) -> list[tuple[str, Path]]:
    with manifest.open(newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    if not rows or "id" not in rows[0]:
        raise ValueError("manifest must have id,sha256 columns and at least one row")
    ids = [str(row["id"]).strip() for row in rows]
    if any(not x for x in ids) or len(set(ids)) != len(ids):
        raise ValueError("manifest ids must be unique and nonempty")
    expected_sha = {str(row["id"]).strip(): str(row.get("sha256") or "").strip().lower() for row in rows}
    ordered = sorted(ids, key=lambda item: hashlib.sha256(f"{nonce}:{item}".encode()).hexdigest())
    result = []
    for item in ordered:
        path = images / item
        if not path.is_file():
            choices = sorted(images.glob(item + ".*")) if not Path(item).suffix else []
            if len(choices) != 1:
                raise FileNotFoundError(f"input image not found for id={item}")
            path = choices[0]
        if expected_sha[item] and hashlib.sha256(path.read_bytes()).hexdigest() != expected_sha[item]:
            raise ValueError(f"sha256 of {path} does not match manifest.csv (id={item})")
        result.append((item, path))
    return result


def multipart(data: bytes, name: str) -> tuple[bytes, str]:
    boundary = "roadcount-" + uuid.uuid4().hex
    header = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{Path(name).name}\"\r\n"
              "Content-Type: application/octet-stream\r\n\r\n").encode()
    return header + data + f"\r\n--{boundary}--\r\n".encode(), f"multipart/form-data; boundary={boundary}"


def predict(item: tuple[str, Path], *, url: str, key: str, tag: str, model: str,
            timeout: float) -> dict[str, Any]:
    item_id, path = item
    sent = timestamp()
    recv = None
    status = 0
    request_id = upstream = error = None
    raw = answer = None
    try:
        body, content_type = multipart(path.read_bytes(), path.name)
        headers = {"Content-Type": content_type, "Authorization": f"Bearer {key}",
                   "X-Item-Id": item_id}
        if model == "baseline":
            headers["X-Model"] = "baseline"
        request = Request(url, data=body, method="POST", headers=headers)
        try:
            response = urlopen(request, timeout=timeout)
        except HTTPError as exc:
            response = exc
        request_id = response.headers.get("X-Request-Id")
        upstream = response.headers.get("X-Upstream")
        payload = response.read()
        status = int(response.status)  # set after the body arrived: a read timeout stays status 0
        recv = timestamp()
        if status != 200:
            error = f"HTTP {status}"
        else:
            result = json.loads(payload.decode("utf-8"))
            candidate_raw, candidate_answer = result.get("raw"), result.get("answer")
            boxes_ok = isinstance(candidate_raw, dict) and isinstance(candidate_raw.get("boxes"), list)
            if boxes_ok:
                boxes_ok = all(
                    isinstance(box, dict)
                    and box.get("cls") in {"car", "bus", "truck"}
                    and isinstance(box.get("conf"), (int, float))
                    and 0 <= box["conf"] <= 1
                    and isinstance(box.get("xyxy"), list)
                    and len(box["xyxy"]) == 4
                    and all(isinstance(coord, (int, float)) for coord in box["xyxy"])
                    for box in candidate_raw["boxes"]
                )
                boxes_ok = boxes_ok and isinstance(candidate_raw.get("conf_threshold"), (int, float)) and isinstance(candidate_raw.get("imgsz"), int)
            answer_ok = isinstance(candidate_answer, dict) and all(
                isinstance(candidate_answer.get(k), int) and candidate_answer[k] >= 0 for k in ("car", "bus", "truck")
            )
            if not boxes_ok or not answer_ok:
                error = "response does not match Track A prediction schema"
            else:
                raw, answer = candidate_raw, candidate_answer
    except (OSError, URLError, TimeoutError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        recv = timestamp()
        error = f"{type(exc).__name__}: {exc}"
        if not isinstance(exc, (UnicodeDecodeError, json.JSONDecodeError, ValueError)):
            status = 0  # connection error / timeout
    return {"tag": tag, "id": item_id, "model": "baseline" if model == "baseline" else "trained",
            "request_id": request_id, "x_upstream": upstream, "t_send": sent, "t_recv": recv,
            "status": status, "raw": raw, "answer": answer, "error": error}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", choices=("baseline", "trained"), required=True)
    parser.add_argument("--url", default=os.getenv("AI_BASE_URL", "http://127.0.0.1:8080").rstrip("/") + "/v1/detect")
    parser.add_argument("--api-key", default=os.getenv("AI_API_KEY", "hw-mock-key"))
    parser.add_argument("--manifest", type=Path, default=HW / "hidden_eval" / "manifest.csv")
    parser.add_argument("--images", type=Path, default=HW / "hidden_eval")
    parser.add_argument("--nonce")
    parser.add_argument("--tag", default=os.getenv("STUDENT_TAG", ""))
    parser.add_argument("--timeout", type=float, default=60)
    parser.add_argument("--output", type=Path, help="default ~/hw/results/quality/<model file>")
    parser.add_argument("--overwrite", action="store_true", help="replace an aborted earlier run")
    args = parser.parse_args()
    try:
        if not args.tag:
            raise ValueError("set STUDENT_TAG (hw-2a-<nonce6>)")
        items = load_order(args.manifest, args.images, get_nonce(args.nonce, Path.cwd()))
        output = args.output or HW / "results" / "quality" / (
            "baseline_predictions.jsonl" if args.model == "baseline" else "predictions.jsonl")
        output.parent.mkdir(parents=True, exist_ok=True)
        if output.exists() and output.stat().st_size and not args.overwrite:
            raise ValueError(f"{output} already has rows; one run per model (no re-sends). Use --overwrite only "
                             "if the earlier run was aborted before it finished.")
        manifest_copy = output.parent / "manifest.csv"
        if not manifest_copy.exists():
            shutil.copyfile(args.manifest, manifest_copy)  # commit only manifest.csv, never the inputs
        rows = []
        with output.open("w", encoding="utf-8") as f, \
                concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            # 4 requests in flight; map() yields in ORDER, so each row is written as soon as it and all
            # earlier items are answered (dashboard panel 4 reads this file live). No retries.
            for row in pool.map(lambda item: predict(item, url=args.url, key=args.api_key, tag=args.tag,
                                                     model=args.model, timeout=args.timeout), items):
                f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
                f.flush()
                rows.append(row)
        failures = sum(row["error"] is not None for row in rows)
        print(f"wrote {len(rows)} ordered predictions to {output}; errors={failures}")
        return 0
    except (OSError, ValueError) as exc:
        print(f"eval_hidden: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
