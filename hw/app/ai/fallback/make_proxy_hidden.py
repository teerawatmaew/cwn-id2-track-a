#!/usr/bin/env python3
"""Fallback stand-in for the hidden evaluation set (Track A · RoadCount), used ONLY if the
instructor's hidden_eval/ is not distributed. Its use must be disclosed in DELIVERY.md.

Method mirrors the instructor's own worked example (example/A_sitefleet: "สุ่มจาก split test ด้วย seed
คงที่ 20261211"): 200 images sampled without replacement from the dataset's `test` split (966 images,
never used for training, checkpoint or conf_threshold selection) with random.Random(20261211).

Writes, OUTSIDE the repository:
  <out>/<id>.jpg            original image bytes, id = 8 hex chars (random, seeded)
  <out>/manifest.csv        id,sha256 (the only file that goes into results/quality/)
  <out>/../proxy_truth.jsonl  {"id","source_index","answer":{"car","bus","truck"}} for our own scoring
                              (public labels of the test split; never read by training code)

usage:  python3 make_proxy_hidden.py --out ~/hidden_eval
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import random
from pathlib import Path

SEED = 20261211
N_ITEMS = 200
TEST_COUNT = 966
CATEGORY_TO_CLASS = {5: "car", 1: "bus", 3: "bus", 4: "bus", 7: "bus",
                     2: "truck", 6: "truck", 8: "truck", 9: "truck", 10: "truck", 11: "truck", 12: "truck"}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--n", type=int, default=N_ITEMS)
    args = ap.parse_args()
    from datasets import Image as HFImage, load_dataset  # type: ignore
    from PIL import Image as PILImage

    rows = load_dataset("Francesco/vehicles-q0x2v", split="test", data_files={"test": "data/test-*.parquet"})
    rows = rows.cast_column("image", HFImage(decode=False))
    if len(rows) != TEST_COUNT:
        raise SystemExit(f"expected {TEST_COUNT} test images, got {len(rows)}")
    rng = random.Random(SEED)
    picks = rng.sample(range(TEST_COUNT), args.n)
    ids: list[str] = []
    while len(ids) < args.n:  # random 8-hex ids, unique, from the same seeded generator
        cand = f"{rng.getrandbits(32):08x}"
        if cand not in ids:
            ids.append(cand)

    out = args.out.expanduser()
    out.mkdir(parents=True, exist_ok=True)
    manifest, truth = [], []
    for item_id, index in zip(ids, picks):
        row = rows[index]
        data = row["image"].get("bytes") or Path(row["image"]["path"]).read_bytes()
        with PILImage.open(io.BytesIO(data)) as probe:
            suffix = ".png" if (probe.format or "").upper() == "PNG" else ".jpg"
        (out / f"{item_id}{suffix}").write_bytes(data)
        manifest.append((item_id, hashlib.sha256(data).hexdigest()))
        counts = {"car": 0, "bus": 0, "truck": 0}
        for category in row["objects"]["category"]:
            name = CATEGORY_TO_CLASS.get(int(category))
            if name:
                counts[name] += 1
        truth.append({"id": item_id, "source_split": "test", "source_index": index, "answer": counts})
    with (out / "manifest.csv").open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["id", "sha256"])
        w.writerows(manifest)
    with (out.parent / "proxy_truth.jsonl").open("w", encoding="utf-8") as fh:
        for t in truth:
            fh.write(json.dumps(t) + "\n")
    print(f"wrote {len(manifest)} images + manifest.csv to {out}; truth -> {out.parent / 'proxy_truth.jsonl'}")


if __name__ == "__main__":
    main()
