#!/usr/bin/env python3
"""Independent re-computation of summary.json from loadgen_raw.jsonl (README 'นิยามที่ hw_checker ใช้').

Integer-millisecond arithmetic, written separately from ai/loadgen/summarize.py.
usage: recheck_summary.py RAW SUMMARY [WARMUP_S MEASURE_S]
"""
import json
import sys
from datetime import datetime, timezone

raw_path, summary_path = sys.argv[1], sys.argv[2]
W = int(float(sys.argv[3]) * 1000) if len(sys.argv) > 3 else 10_000
D = int(float(sys.argv[4]) * 1000) if len(sys.argv) > 4 else 60_000
SLO_P95, SLO_ERR = 500, 1.0


def ms(ts):  # "2026-12-20T08:15:30.123Z" -> integer ms since epoch
    d = datetime.strptime(ts, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc)
    return int(round(d.timestamp() * 1000))


def ok(r):
    return r["status"] == 200 and r["error"] is None


rows = [json.loads(x) for x in open(raw_path, encoding="utf-8") if x.strip()]
summary = json.load(open(summary_path, encoding="utf-8"))
groups = {}
for r in rows:
    groups.setdefault((r["config"], r["n"], r["run"]), []).append(r)

problems = 0
for cfg in ("c1", "c2", "c3"):
    mine = {}
    for (c, n, run), rs in groups.items():
        if c != cfg or run != 1:
            continue
        start = ms(rs[0]["level_start"])
        assert all(x["level_start"] == rs[0]["level_start"] for x in rs)
        counted = [x for x in rs if start + W <= ms(x["t_start"]) < start + W + D]
        good = [x for x in counted if ok(x)]
        lat = sorted(ms(x["t_end"]) - ms(x["t_start"]) for x in good)
        k = -(-95 * len(lat) // 100)  # ceil(0.95 * len)
        p95 = lat[k - 1] if lat else None
        err = (len(counted) - len(good)) * 100 / len(counted) if counted else 100.0
        mine[n] = dict(requests=len(counted), errors=len(counted) - len(good), p95=p95,
                       err=err, thr=len(good) * 1000 / D, ok=p95 is not None and p95 <= SLO_P95 and err < SLO_ERR)
    cap = max([n for n, v in mine.items() if v["ok"]], default=0)
    rep = {(lv["n"]): lv for lv in summary[cfg]["levels"] if lv["run"] == 1}
    print(f"{cfg}: capacity mine={cap} summary={summary[cfg]['capacity']}")
    problems += cap != summary[cfg]["capacity"]
    for n, v in sorted(mine.items()):
        s = rep.get(n, {})
        same = (s.get("requests") == v["requests"] and s.get("errors") == v["errors"]
                and s.get("pass") == v["ok"]
                and (v["p95"] is None and s.get("p95_ms") is None or abs(s.get("p95_ms", -1) - v["p95"]) <= 0.01 * v["p95"])
                and abs(s.get("throughput_rps", -1) - v["thr"]) <= 0.01 * max(v["thr"], 1e-9)
                and abs(s.get("error_rate_pct", -1) - v["err"]) <= 0.01 * max(v["err"], 1e-9))
        problems += not same
        print(f"  n={n}: mine requests={v['requests']} errors={v['errors']} p95={v['p95']} thr={v['thr']:.4f} "
              f"err%={v['err']:.4f} pass={v['ok']} | summary requests={s.get('requests')} errors={s.get('errors')} "
              f"p95={s.get('p95_ms')} thr={s.get('throughput_rps')} pass={s.get('pass')} -> {'MATCH' if same else 'DIFF'}")

fo = [r for r in rows if r["config"] == "failover" and r["run"] == 1]
if fo:
    t0 = ms(fo[0]["level_start"])
    e = [sum(1 for r in fo if lo <= ms(r["t_start"]) - t0 < hi and not ok(r)) for lo, hi in ((0, 30_000), (30_000, 40_000), (40_000, 90_000))]
    s = summary["failover"]
    same = [s["errors_0_30"], s["errors_30_40"], s["errors_40_90"], s["n_users"], s["pass"]] == e + [fo[0]["n"], e[2] == 0]
    problems += not same
    per_window = [sum(1 for r in fo if lo <= ms(r["t_start"]) - t0 < hi) for lo, hi in ((0, 30_000), (30_000, 40_000), (40_000, 90_000))]
    print(f"failover: mine errors={e} requests/window={per_window} n_users={fo[0]['n']} | summary "
          f"{[s['errors_0_30'], s['errors_30_40'], s['errors_40_90']]} n_users={s['n_users']} -> {'MATCH' if same else 'DIFF'}")
    after = sorted({r["x_upstream"] for r in fo if r["x_upstream"] and ms(r["t_start"]) - t0 >= 31_000})
    print(f"failover: x_upstream values for t_start >= 31 s: {after}")

# Every raw row has the schema fields of README 'loadgen_raw.jsonl'
need = {"tag", "request_id", "x_upstream", "status", "error", "config", "n", "run", "user", "item_id",
        "level_start", "t_start", "t_first", "t_end"}
missing = [r for r in rows if not need <= r.keys()]
print(f"rows={len(rows)} rows missing fields={len(missing)} tags={sorted({r['tag'] for r in rows})}")
sys.exit(1 if problems or missing else 0)
