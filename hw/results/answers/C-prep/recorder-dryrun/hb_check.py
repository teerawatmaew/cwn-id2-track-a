import json, hashlib, sys
lines = open(sys.argv[1], "rb").read().splitlines()
prev = "0" * 64; ok = True
for raw in lines:
    r = json.loads(raw)
    ok &= r["prev_hash"] == prev; prev = hashlib.sha256(raw).hexdigest()
    g = [(x["index"], x["mem_used_mb"]) for x in r["gpus"]]
    print(r["seq"], r["ts_utc"][11:19], r["phase"].ljust(8), r["reason"].ljust(12), g, sorted(r["files"]), r["last_push"], "static" if "static" in r else "")
print("chain ok", ok, "lines", len(lines))
