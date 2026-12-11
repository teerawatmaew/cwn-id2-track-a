#!/usr/bin/env python3
"""Validation for RoadCount track A: Baseline (yolo11s.pt, COCO 2/5/7 → car/bus/truck) vs the trained best.pt.

Picks ONE conf_threshold (0.10–0.90) from the validation split only (max status_agreement, ties → smaller total
count error → lower threshold), uses it and the training imgsz for both models, and writes under --out
(default results/train): val_predictions.jsonl · val-metrics.json · conf_threshold/imgsz in train-config.json.
status_agreement and wape_car/bus/truck use R1–R3 + G7 (no R4); a null answer counts as a mismatch and 0 in WAPE.

The code lives in train.py (``train.py eval``) so training and validation share one metric implementation:
  python ai/train/eval_val.py                 # after train.py
  python ai/train/eval_val.py --dry-run       # CPU · 8 validation images · results/train-dryrun
  python ai/train/eval_val.py --selftest      # worked example in the problem (50.0 · 7.5 · 0.0 · 9.1)
  python ai/train/eval_val.py --recompute results/train/val_predictions.jsonl
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import train  # noqa: E402


def main(argv: list[str]) -> int:
    if argv[:1] == ["--selftest"]:
        return train.main(["selftest"])
    if argv[:1] == ["--recompute"]:
        return train.main(["recompute", *(["--file", argv[1]] if len(argv) > 1 else [])])
    if argv[:1] in (["-h"], ["--help"]):
        print(__doc__)
        return train.main(["eval", "--help"])
    return train.main(["eval", *argv])


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
