"""Shared nonce-derived identity values for RoadCount training and evaluation."""

from __future__ import annotations

import csv
import hashlib
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]


def read_nonce() -> str:
    nonce = os.environ.get("NONCE", "").strip()
    if not nonce:
        for path in (APP / "hw" / "nonce.txt", Path.home() / "hw" / "nonce.txt"):
            if path.is_file():
                nonce = path.read_text(encoding="utf-8").strip()
                break
    if not nonce:
        raise RuntimeError("Set NONCE or provide hw/nonce.txt (the assigned nonce is required).")
    if len(nonce) != 12 or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789" for c in nonce):
        raise ValueError("NONCE must be the assigned 12-character lowercase alphanumeric value.")
    return nonce


NONCE = read_nonce()
SEED = int(hashlib.sha256(NONCE.encode("utf-8")).hexdigest()[:8], 16)


def order_ids(ids: list[str] | tuple[str, ...]) -> list[str]:
    """Sort manifest IDs exactly as the central spec's nonce ordering formula."""
    return sorted((str(item) for item in ids), key=lambda item: hashlib.sha256(f"{NONCE}:{item}".encode("utf-8")).hexdigest())


def _manifest_ids() -> list[str]:
    candidates = (Path.home() / "hw" / "hidden_eval" / "manifest.csv", APP / "hidden_eval" / "manifest.csv",
                  APP / "results" / "eval" / "manifest.csv")
    for path in candidates:
        if path.is_file():
            with path.open(newline="", encoding="utf-8") as stream:
                return order_ids([row["id"] for row in csv.DictReader(stream) if row.get("id")])
    return []


# Populated when the hidden evaluation manifest is present; callers can use
# order_ids(ids) when loading a manifest supplied later.
ORDER = _manifest_ids()
