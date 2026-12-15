#!/usr/bin/env python3
"""Write results/deploy/E2E.md for step C1 from the web (AI_MODE=gpu) after the 10 ORDER items finished.

Reads the 10 items from the web API as staff1 (the user who submitted them), using the item ids that
gpu-e2e.mjs saved in c1-items.json (or, without it, the newest row per filename of the first 10 ORDER ids).
With --access-log it checks every request_id against nginx_access.log of the rented machine
(format request_id|msec|upstream_addr|...|tag): found once, $upstream_addr ends with the web's x_upstream,
last field = STUDENT_TAG, and both GPU groups (81xx and 82xx) appear. Exit 1 when a check fails.

  ssh -p <port> root@<host> cat hw/results/serving/nginx_access.log > /tmp/nginx_access.c1.log   # read only
  python3 hw/app/ai/deploy/e2e_report.py --base-url http://localhost:3430 \
      --c1-items hw/results/deploy/c1-items.json --access-log /tmp/nginx_access.c1.log \
      --out hw/results/deploy/E2E.md
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import http.cookiejar
import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

FINAL = {"OK", "WARN", "ALERT", "INVALID", "ERROR"}
HW = Path(__file__).resolve().parents[3]


def group(addr: str) -> str:
    port = addr.rsplit(":", 1)[-1] if addr else ""
    return "GPU 0" if re.fullmatch(r"81\d\d", port) else "GPU 1" if re.fullmatch(r"82\d\d", port) else "?"


class Web:
    def __init__(self, base: str) -> None:
        self.base = base.rstrip("/")
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, path: str, data: dict | None = None):
        body = json.dumps(data).encode() if data is not None else None
        req = urllib.request.Request(self.base + path, data=body, headers={"content-type": "application/json"} if body else {})
        with self.opener.open(req, timeout=30) as res:
            raw = res.read().decode()
        return json.loads(raw) if raw.lstrip().startswith(("{", "[")) else raw


def order_ids(hidden: Path, nonce: str) -> list[str]:
    with (hidden / "manifest.csv").open(newline="", encoding="utf-8-sig") as f:
        ids = [r["id"].strip() for r in csv.DictReader(f)]
    return sorted(ids, key=lambda i: hashlib.sha256(f"{nonce}:{i}".encode()).hexdigest())


def read_access_log(path: Path) -> dict[str, list[list[str]]]:
    lines: dict[str, list[list[str]]] = {}
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        f = raw.split("|")
        if len(f) >= 9:
            lines.setdefault(f[0], []).append(f)
    return lines


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--base-url", default="http://localhost:3430")
    p.add_argument("--username", default="staff1")
    p.add_argument("--password", default="Hw-test-pass")
    p.add_argument("--c1-items", type=Path, default=HW / "results" / "deploy" / "c1-items.json")
    p.add_argument("--hidden", type=Path, default=Path.home() / "hw" / "hidden_eval", help="fallback without --c1-items")
    p.add_argument("--nonce", default="", help="fallback without --c1-items")
    p.add_argument("--access-log", type=Path, default=None, help="copy of ~/hw/results/serving/nginx_access.log")
    p.add_argument("--out", type=Path, default=HW / "results" / "deploy" / "E2E.md")
    a = p.parse_args()

    web = Web(a.base_url)
    web.call("/api/auth/login", {"username": a.username, "password": a.password})
    rows = web.call("/api/items")["items"]
    html = web.call("/results")
    stamp = {k: v for k, v in re.findall(r'data-(student-tag|ai-mode|commit|time-utc|vast-instance-id)="([^"]*)"', html)}

    if a.c1_items.is_file():
        c1 = json.loads(a.c1_items.read_text(encoding="utf-8"))
        wanted = [(x["id"], x["filename"], x.get("item_id")) for x in c1["items"]]
        source = f"item ids saved by gpu-e2e.mjs ({a.c1_items.name}, batch {c1.get('batch_id')})"
    else:
        ids = order_ids(a.hidden, a.nonce)[:10]
        wanted = [(i, None, None) for i in ids]
        source = "newest web row per filename of the first 10 ORDER ids"
    picked = []
    for oid, fname, item_id in wanted:
        if item_id:
            match = [r for r in rows if r["id"] == item_id]
        else:
            match = [r for r in rows if (fname and r["filename"] == fname) or Path(r["filename"]).stem == oid or r["filename"] == oid]
        picked.append((oid, match[0] if match else None))  # /api/items is newest first

    log = read_access_log(a.access_log) if a.access_log else None
    tag = stamp.get("student-tag", "")
    problems: list[str] = []
    table = []
    for n, (oid, r) in enumerate(picked, 1):
        if r is None:
            problems.append(f"{oid}: not found in the web")
            table.append(f"| {n} | `{oid}` | — | — | — | — |")
            continue
        rid, ups, status = r.get("requestId") or "", r.get("upstream") or "", r["status"]
        if not re.fullmatch(r"[0-9a-f]{32}", rid):
            problems.append(f"{oid}: request_id {rid!r} is not 32 hex")
        if status not in FINAL:
            problems.append(f"{oid}: status {status} is not final")
        found = "not checked"
        if log is not None:
            hits = log.get(rid, [])
            if len(hits) != 1:
                problems.append(f"{oid}: request_id found {len(hits)} times in nginx_access.log")
                found = f"no ({len(hits)})"
            else:
                f = hits[0]
                ok_up = [s.strip() for s in re.split(r",|\s:\s", f[2]) if s.strip()][-1:] == [ups]
                ok_tag = f[-1].strip() == tag
                if not ok_up:
                    problems.append(f"{oid}: log upstream {f[2]!r} != x_upstream {ups!r}")
                if not ok_tag:
                    problems.append(f"{oid}: log tag {f[-1]!r} != {tag!r}")
                found = f"yes · status {f[5]} · `{f[2]}`" if ok_up and ok_tag else "mismatch"
        table.append(f"| {n} | `{oid}` | `{rid}` | `{ups}` ({group(ups)}) | {status} | {found} |")

    groups = sorted({group((r or {}).get("upstream") or "") for _, r in picked if r})
    if not {"GPU 0", "GPU 1"} <= set(groups):
        problems.append(f"x_upstream covers {groups}, need GPU 0 (81xx) and GPU 1 (82xx)")
    if stamp.get("ai-mode") != "gpu":
        problems.append(f"web AI_MODE is {stamp.get('ai-mode')!r}, not gpu")

    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    out = [
        "# E2E · C1 · 10 รายการแรกของ ORDER ผ่านเว็บ (AI_MODE=gpu)",
        "",
        f"สร้างเมื่อ {now} ด้วย `hw/app/ai/deploy/e2e_report.py` · อ่านจากเว็บ `{a.base_url}` ในชื่อ `{a.username}` · {source}",
        "",
        f"build-stamp: ป้าย `{tag}` · AI_MODE `{stamp.get('ai-mode', '')}` · commit `{stamp.get('commit', '')}` · "
        f"instance `{stamp.get('vast-instance-id', '')}` · เวลาเซิร์ฟเวอร์ `{stamp.get('time-utc', '')}`",
        "",
        "| # | item | request_id | x_upstream | status | พบใน nginx_access.log |",
        "|---|---|---|---|---|---|",
        *table,
        "",
        f"กลุ่ม GPU ใน x_upstream: {' · '.join(groups)}",
        "",
        ("ตรวจ request_id กับ `nginx_access.log` ของเครื่องที่เช่า: "
         + ("ผ่านทุกรายการ" if log is not None and not problems else "ยังไม่ได้ตรวจ" if log is None else "ไม่ผ่าน")),
    ]
    if problems:
        out += ["", "ปัญหาที่พบ:", *[f"- {x}" for x in problems]]
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text("\n".join(out) + "\n", encoding="utf-8")
    print("\n".join(out))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
