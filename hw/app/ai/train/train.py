#!/usr/bin/env python3
"""Fine-tune YOLO11s on RoadCount car/bus/truck and measure it on validation.

Subcommands (default ``train``):

  train     Fine-tune ``yolo11s.pt`` on the 3-class set from prepare_data.py on
            1 GPU (track A) and stop by itself before the time budget: an
            epoch-level guard stops after the last epoch that fits in
            ``--budget-min`` (default 52), and a watchdog in the launcher
            terminates the training child at ``--kill-min`` (default 56) and
            keeps the best.pt saved at the last finished epoch, so the train
            phase always ends before 60 minutes. Writes, under ``--out``
            (default ``~/hw/results/train``): train-log.csv (1 row per optimizer
            step) · val-log.csv (1 row per epoch) · train-config.json ·
            curves.png · weights/best.pt · model-card.json. The dataset
            (default ``~/hw/data/roadcount``) and the Ultralytics run folder
            (``~/hw/work/ultralytics``) stay outside ``~/hw/results``.
  eval      Same as ai/train/eval_val.py: run Baseline (COCO 2/5/7 →
            car/bus/truck, untrained) and the trained best.pt on validation,
            pick ONE conf_threshold (0.10–0.90) from validation only, compute
            status_agreement and wape_car/bus/truck for both, write
            val_predictions.jsonl · val-metrics.json and put conf_threshold
            (and imgsz) into train-config.json.
  recompute Recompute the metrics from an existing val_predictions.jsonl.
  selftest  Check the metric code against the worked example in the problem
            (50.0 · 7.5 · 0.0 · 9.1) and the R1–R3/G7 edge table.

Status for the metrics uses R1–R3 + G7 only (R4 is not used); a line whose
``answer`` is null counts as a status mismatch and as 0 of every class in WAPE.
The split ``test`` is never read: only the train/validation folders that
prepare_data.py wrote are used.

Seed: ``SEED`` from ai/train/common.py; if that module is absent, the same
formula from the central spec is applied to NONCE (env ``NONCE`` or
``hw/nonce.txt``). Tag: env ``STUDENT_TAG`` (``hw-2a-<nonce6>``).

Dry run on CPU (8 images, 1 epoch):
  python ai/train/train.py train --dry-run && python ai/train/eval_val.py --dry-run
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import random
import shutil
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from fractions import Fraction
from pathlib import Path
from typing import Any, Iterable

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
# Rental layout (README "ระบบหลักฐาน"): results are written live under ~/hw/results (recorder --watch);
# the dataset and Ultralytics scratch files stay outside it so the recorder hashes only result files.
HW_HOME = Path(os.environ.get("HW_HOME", Path.home() / "hw")).expanduser()
DEFAULT_OUT = HW_HOME / "results" / "train"
DEFAULT_DATA = HW_HOME / "data" / "roadcount" / "dataset.yaml"
WORK_DIR = HW_HOME / "work"
CLASS_NAMES = ("car", "bus", "truck")
BASELINE_COCO = {2: "car", 5: "bus", 7: "truck"}  # COCO ids counted by the Baseline
RAW_MIN_CONF = 0.10  # raw.boxes keeps every box with conf >= 0.10
THRESHOLDS = [round(0.10 + 0.05 * i, 2) for i in range(17)]  # 0.10 … 0.90
HARD_LIMIT_MIN = 60.0
REQUIRED_GPUS = 1  # track A trains on 1 GPU (README track table); serving uses both
TRAIN_LOG_FIELDS = ["tag", "ts_utc", "step", "epoch", "train_loss", "lr", "gpu_mem_mb"]
VAL_LOG_FIELDS = ["tag", "ts_utc", "epoch", "step", "val_loss", "val_metric"]
STATUS_RANK = {"OK": 0, "WARN": 1, "ALERT": 2, "INVALID": 3}  # G7


# --------------------------------------------------------------------------- identity / seed

def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def read_nonce() -> str | None:
    nonce = os.environ.get("NONCE", "").strip()
    if nonce:
        return nonce
    candidates = [os.environ.get("NONCE_FILE", ""), APP / "hw" / "nonce.txt", Path.cwd() / "hw" / "nonce.txt",
                  Path.home() / "hw" / "nonce.txt"]
    for path in candidates:
        if path and Path(path).is_file():
            value = Path(path).read_text(encoding="utf-8").strip()
            if value:
                return value
    return None


def load_seed() -> tuple[int, str]:
    """SEED from common.py (shared with prepare_data.py), else the spec formula on NONCE."""
    if str(HERE) not in sys.path:
        sys.path.insert(0, str(HERE))
    try:
        from common import SEED  # type: ignore
        return int(SEED), "common.py"
    except ImportError:
        pass
    except (RuntimeError, ValueError) as exc:  # common.py accepts only a 12-char assigned nonce
        print(f"[train.py] common.py: {exc} · using the same formula on NONCE", file=sys.stderr)
    nonce = read_nonce()
    if not nonce:
        raise SystemExit("train.py: need ai/train/common.py (SEED) or NONCE (env NONCE or hw/nonce.txt)")
    return int(hashlib.sha256(nonce.encode()).hexdigest()[:8], 16), "sha256(NONCE)[:8]"


def load_tag() -> str:
    tag = os.environ.get("STUDENT_TAG", "").strip()
    if tag:
        return tag
    nonce = read_nonce()
    if not nonce:
        raise SystemExit("train.py: need env STUDENT_TAG (hw-2a-<nonce6>) or NONCE")
    return f"hw-2a-{nonce[:6]}"


def seed_everything(seed: int) -> None:
    random.seed(seed)
    os.environ["PYTHONHASHSEED"] = str(seed)
    try:
        import numpy as np
        np.random.seed(seed % 2**32)
    except ImportError:
        pass
    try:
        import torch
        torch.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
    except ImportError:
        pass


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(path)


# --------------------------------------------------------------------------- metrics (R1–R3 + G7)

def status_of(counts: dict[str, int] | None) -> str | None:
    """Status from counts with R1–R3 and G7; R4 (image size) is not used for the metric."""
    if counts is None:
        return None
    car, bus, truck = (int(counts.get(k, 0)) for k in CLASS_NAMES)
    total, heavy = car + bus + truck, bus + truck
    status = "OK" if total <= 15 else "WARN" if total <= 30 else "ALERT"  # R1
    if total >= 1 and heavy * 100 > 40 * total and STATUS_RANK[status] < STATUS_RANK["WARN"]:  # R2
        status = "WARN"
    if truck >= 8:  # R3
        status = "ALERT"
    return status


def round1(value: Fraction | None) -> float | None:
    """Round half up to 1 decimal using exact arithmetic (9.0909… → 9.1)."""
    if value is None:
        return None
    tenths = value * 10
    return float(Fraction((tenths.numerator * 2 + tenths.denominator) // (2 * tenths.denominator), 10))


def compute_metrics(rows: Iterable[tuple[dict[str, int] | None, dict[str, int]]]) -> dict[str, Any]:
    """rows = (answer or None, truth). Returns status_agreement and wape_* (1 decimal)."""
    n = agree = 0
    abs_err = {k: 0 for k in CLASS_NAMES}
    truth_sum = {k: 0 for k in CLASS_NAMES}
    for answer, truth in rows:
        n += 1
        if answer is not None and status_of(answer) == status_of(truth):
            agree += 1
        for k in CLASS_NAMES:
            predicted = int(answer.get(k, 0)) if answer is not None else 0  # null → 0 of every class
            abs_err[k] += abs(predicted - int(truth.get(k, 0)))
            truth_sum[k] += int(truth.get(k, 0))
    result: dict[str, Any] = {
        "n": n,
        "agree": agree,
        "status_agreement": round1(Fraction(agree * 100, n)) if n else None,
    }
    for k in CLASS_NAMES:
        result[f"wape_{k}"] = round1(Fraction(abs_err[k] * 100, truth_sum[k])) if truth_sum[k] else None
    result["abs_error"] = abs_err
    result["truth_total"] = truth_sum
    return result


def answer_from_boxes(boxes: list[dict[str, Any]], conf_threshold: float) -> dict[str, int]:
    counts = {k: 0 for k in CLASS_NAMES}
    for box in boxes:
        if box["cls"] in counts and box["conf"] >= conf_threshold:
            counts[box["cls"]] += 1
    return counts


def cmd_selftest(_: argparse.Namespace) -> int:
    example = [  # problem §6 worked example (car, bus, truck)
        ({"car": 13, "bus": 1, "truck": 2}, {"car": 12, "bus": 1, "truck": 2}),
        ({"car": 18, "bus": 0, "truck": 1}, {"car": 20, "bus": 0, "truck": 1}),
        ({"car": 3, "bus": 1, "truck": 7}, {"car": 3, "bus": 1, "truck": 8}),
        ({"car": 5, "bus": 0, "truck": 0}, {"car": 5, "bus": 0, "truck": 0}),
    ]
    got = compute_metrics(example)
    expected = {"status_agreement": 50.0, "wape_car": 7.5, "wape_bus": 0.0, "wape_truck": 9.1}
    failures = [f"{k}: got {got[k]} expected {v}" for k, v in expected.items() if got[k] != v]

    def c(car: int, bus: int, truck: int) -> dict[str, int]:
        return {"car": car, "bus": bus, "truck": truck}

    edges = [  # problem §5 edge table (R1–R3) and the example's per-row statuses
        (c(15, 0, 0), "OK"), (c(16, 0, 0), "WARN"), (c(17, 0, 0), "WARN"),
        (c(30, 0, 0), "WARN"), (c(31, 0, 0), "ALERT"), (c(32, 0, 0), "ALERT"),
        (c(7, 3, 0), "OK"), (c(6, 4, 0), "OK"), (c(5, 5, 0), "WARN"),
        (c(9, 0, 7), "WARN"), (c(8, 0, 8), "ALERT"), (c(7, 0, 9), "ALERT"),
        (c(12, 1, 2), "OK"), (c(13, 1, 2), "WARN"), (c(3, 1, 8), "ALERT"), (c(3, 1, 7), "WARN"),
        (c(0, 0, 0), "OK"), (c(2, 0, 8), "ALERT"),
    ]
    failures += [f"status{counts}: got {status_of(counts)} expected {want}"
                 for counts, want in edges if status_of(counts) != want]
    # null answer: status mismatch and 0 of every class in WAPE.
    null_case = compute_metrics([(None, c(0, 0, 0)), (None, c(2, 1, 1))])
    if (null_case["status_agreement"], null_case["wape_car"], null_case["wape_bus"]) != (0.0, 100.0, 100.0):
        failures.append(f"null answer handling: {null_case}")
    print(json.dumps({k: got[k] for k in expected}, ensure_ascii=False))
    if failures:
        print("SELFTEST FAIL\n  " + "\n  ".join(failures), file=sys.stderr)
        return 1
    print(f"SELFTEST PASS ({len(edges)} status edges · worked example · null answer)")
    return 0


# --------------------------------------------------------------------------- dataset helpers

def load_dataset_yaml(path: Path) -> dict[str, Any]:
    try:
        import yaml
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except ImportError:  # recent ultralytics no longer depends on PyYAML
        from ultralytics.utils import YAML
        data = YAML.load(path)
    root = Path(data.get("path") or path.parent)
    if not root.is_absolute():
        root = (path.parent / root).resolve()
    data["_root"] = root
    return data


def split_images(data: dict[str, Any], key: str) -> list[Path]:
    folder = data["_root"] / data[key]
    if "test" in Path(data[key]).parts:
        raise SystemExit("train.py: refusing to read a test split")
    suffixes = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in suffixes)


def label_path(image: Path) -> Path:
    parts = list(image.parts)
    idx = len(parts) - 1 - parts[::-1].index("images")
    parts[idx] = "labels"
    return Path(*parts).with_suffix(".txt")


def truth_counts(image: Path) -> dict[str, int]:
    counts = {k: 0 for k in CLASS_NAMES}
    path = label_path(image)
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                counts[CLASS_NAMES[int(float(line.split()[0]))]] += 1
    return counts


def make_subset(data_yaml: Path, dest: Path, limit: int) -> Path:
    """First `limit` (sorted) images of train and validation, for the dry run."""
    data = load_dataset_yaml(data_yaml)
    if dest.exists():
        shutil.rmtree(dest)
    for key, split in (("train", "train"), ("val", "validation")):
        for image in split_images(data, key)[:limit]:
            for src, sub in ((image, "images"), (label_path(image), "labels")):
                if src.is_file():
                    (dest / split / sub).mkdir(parents=True, exist_ok=True)
                    shutil.copy2(src, dest / split / sub / src.name)
        (dest / split / "labels").mkdir(parents=True, exist_ok=True)
    yaml_path = dest / "dataset.yaml"
    yaml_path.write_text(f"path: {dest.resolve()}\ntrain: train/images\nval: validation/images\n"
                         "names:\n  0: car\n  1: bus\n  2: truck\n", encoding="utf-8")
    return yaml_path


# --------------------------------------------------------------------------- training

class TrainLogger:
    """Ultralytics callbacks: train-log.csv per optimizer step, val-log.csv per epoch, time guard."""

    def __init__(self, out: Path, tag: str, t0: float, budget_s: float, reserve_s: float, main: bool):
        self.out, self.tag, self.t0, self.main = out, tag, t0, main
        self.budget_s, self.reserve_s = budget_s, reserve_s
        self.step = 0
        self.pending: list[float] = []
        self.stepped = False
        self.epoch_times: list[float] = []
        self.epoch_start = time.time()
        self.val_epoch: int | None = None
        self.best_epoch: int | None = None
        self.best_fitness: float | None = None
        self.epochs_done = 0
        self.stopped_by_budget = False
        self.final_metrics: dict[str, float] = {}
        self.save_state()
        for name, fields in (("train-log.csv", TRAIN_LOG_FIELDS), ("val-log.csv", VAL_LOG_FIELDS)):
            if not main:  # other DDP ranks keep the step count but never write files
                break
            with (out / name).open("w", newline="", encoding="utf-8") as fh:
                csv.writer(fh).writerow(fields)

    def save_state(self) -> None:
        """train-state.json lets the DDP launcher finalize even if it has to terminate the job."""
        if self.main:
            write_json(self.out / "train-state.json", {
                "epochs_completed": self.epochs_done, "optimizer_steps": self.step, "best_epoch": self.best_epoch,
                "best_fitness": self.best_fitness, "stopped_by_time_budget": self.stopped_by_budget,
                "final_val_best": {k: round(v, 6) for k, v in self.final_metrics.items() if k.startswith("metrics/")},
                "updated_utc": utc_now(),
            })

    def _append(self, name: str, row: list[Any]) -> None:
        with (self.out / name).open("a", newline="", encoding="utf-8") as fh:
            csv.writer(fh).writerow(row)
            fh.flush()

    @staticmethod
    def _loss_value(items: Any) -> float:
        if items is None:
            return float("nan")
        values = items.values() if isinstance(items, dict) else items
        return float(sum(float(v) for v in values))

    def register(self, model: Any) -> None:
        model.add_callback("on_train_start", self.on_train_start)
        model.add_callback("on_train_epoch_start", self.on_train_epoch_start)
        model.add_callback("on_train_batch_end", self.on_train_batch_end)
        model.add_callback("on_train_epoch_end", self.on_train_epoch_end)
        model.add_callback("on_fit_epoch_end", self.on_fit_epoch_end)

    def on_train_start(self, trainer: Any) -> None:
        original = trainer.optimizer_step

        def optimizer_step_logged() -> None:
            original()
            self.step += 1
            self.stepped = True
            if not self.main:
                return
            losses = self.pending + [self._loss_value(trainer.loss_items)]
            self.pending = []
            mem = 0.0
            if trainer.device.type == "cuda":
                import torch
                mem = torch.cuda.memory_reserved(trainer.device) / 2**20
            self._append("train-log.csv", [
                self.tag, utc_now(), self.step, trainer.epoch + 1,
                f"{sum(losses) / len(losses):.6f}", f"{trainer.optimizer.param_groups[0]['lr']:.8g}", f"{mem:.0f}",
            ])

        trainer.optimizer_step = optimizer_step_logged

    def on_train_epoch_start(self, trainer: Any) -> None:
        self.epoch_start = time.time()

    def on_train_batch_end(self, trainer: Any) -> None:
        if self.stepped:  # this batch's loss was already written with its optimizer step
            self.stepped = False
        elif self.main:
            self.pending.append(self._loss_value(trainer.loss_items))  # gradient accumulation

    def on_train_epoch_end(self, trainer: Any) -> None:
        self.val_epoch = trainer.epoch

    def on_fit_epoch_end(self, trainer: Any) -> None:
        if self.val_epoch != trainer.epoch:  # final_eval() re-fires this hook on best.pt
            if self.main:
                self.final_metrics = {k: float(v) for k, v in (trainer.metrics or {}).items()}
                self.save_state()
            return
        self.val_epoch = None
        self.epochs_done = trainer.epoch + 1
        self.epoch_times.append(time.time() - self.epoch_start)
        if not self.main:
            return
        metrics = trainer.metrics or {}
        val_loss = sum(float(metrics.get(f"val/{k}", 0.0)) for k in ("box_loss", "cls_loss", "dfl_loss"))
        self._append("val-log.csv", [self.tag, utc_now(), trainer.epoch + 1, self.step,
                                     f"{val_loss:.6f}", f"{float(metrics.get('metrics/mAP50(B)', 0.0)):.6f}"])
        if trainer.fitness is not None and (self.best_fitness is None or float(trainer.fitness) > self.best_fitness):
            self.best_fitness, self.best_epoch = float(trainer.fitness), trainer.epoch + 1
        # Time guard: stop if one more epoch (+25%) and the final steps would cross the budget.
        elapsed = time.time() - self.t0
        if elapsed + 1.25 * max(self.epoch_times) + self.reserve_s > self.budget_s and not trainer.stop:
            trainer.stop = True  # broadcast to every DDP rank by the trainer before the next epoch
            self.stopped_by_budget = True
            print(f"[train.py] time budget: stopping after epoch {trainer.epoch + 1} at {elapsed / 60:.1f} min",
                  flush=True)
        self.save_state()


def plot_curves(out: Path) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    def read(name: str) -> list[dict[str, str]]:
        path = out / name
        return list(csv.DictReader(path.open(encoding="utf-8"))) if path.is_file() else []

    train_rows, val_rows = read("train-log.csv"), read("val-log.csv")
    fig, (ax_loss, ax_metric) = plt.subplots(1, 2, figsize=(12, 4.5), dpi=120)
    if train_rows:
        ax_loss.plot([int(r["step"]) for r in train_rows], [float(r["train_loss"]) for r in train_rows],
                     color="#2a6fdb", linewidth=1, alpha=0.85, label="train loss (per step)")
    if val_rows:
        ax_loss.plot([int(r["step"]) for r in val_rows], [float(r["val_loss"]) for r in val_rows],
                     color="#e0702a", marker="o", markersize=3, linewidth=1.5, label="val loss (per epoch)")
        ax_metric.plot([int(r["epoch"]) for r in val_rows], [float(r["val_metric"]) for r in val_rows],
                       color="#1f9e6e", marker="o", markersize=3, linewidth=1.5)
    ax_loss.set(title="Loss (box + cls + dfl)", xlabel="optimizer step", ylabel="loss")
    ax_loss.legend(frameon=False)
    ax_metric.set(title="Validation mAP50", xlabel="epoch", ylabel="mAP50", ylim=(0, 1))
    for ax in (ax_loss, ax_metric):
        ax.grid(alpha=0.25)
        ax.spines[["top", "right"]].set_visible(False)
    fig.suptitle(f"{os.environ.get('STUDENT_TAG', '')} · YOLO11s fine-tune (car/bus/truck)".strip(" ·"))
    fig.tight_layout()
    fig.savefig(out / "curves.png")
    plt.close(fig)


def resolve_device(device: str | None, dry_run: bool) -> str:
    """CPU for --dry-run; otherwise exactly REQUIRED_GPUS CUDA devices (default "0") or stop."""
    if dry_run:
        return "cpu"
    import torch
    count = torch.cuda.device_count()
    ids = [d.strip() for d in (device or ",".join(str(i) for i in range(REQUIRED_GPUS))).split(",") if d.strip()]
    if len(ids) != REQUIRED_GPUS or not all(d.isdigit() and int(d) < count for d in ids):
        raise SystemExit(f"train.py: training needs {REQUIRED_GPUS} CUDA GPU(s); found {count}, --device "
                         f"{device or 'default 0'} · use --dry-run for the CPU check")
    return ",".join(ids)


def pick_best(run_weights: Path) -> Path:
    """best.pt (best validation fitness) unless it is missing or unreadable (e.g. cut by the watchdog)."""
    import torch
    for name in ("best.pt", "last.pt"):
        path = run_weights / name
        if path.is_file() and path.stat().st_size > 0:
            try:
                torch.load(path, map_location="cpu", weights_only=False)
                return path
            except Exception as exc:  # noqa: BLE001 — fall back to last.pt
                print(f"[train.py] {path} unreadable ({type(exc).__name__}); trying the next checkpoint", flush=True)
    raise SystemExit(f"train.py: no usable checkpoint in {run_weights}")


def run_dir(out: Path) -> Path:
    """Ultralytics project/run folder (last.pt, epoch plots): outside ~/hw/results."""
    return WORK_DIR / "ultralytics" / out.name


def finalize(out: Path, t0: float, killed_by_watchdog: bool) -> int:
    """Copy best.pt, draw curves.png, complete train-config.json and model-card.json (main process only)."""
    state_path = out / "train-state.json"
    state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.is_file() else {}
    config = json.loads((out / "train-config.json").read_text(encoding="utf-8"))
    best_src = pick_best(run_dir(out) / "weights")
    (out / "weights").mkdir(exist_ok=True)
    best = out / "weights" / "best.pt"
    shutil.copy2(best_src, best)
    plot_curves(out)
    train_seconds = round(time.time() - t0, 1)
    epochs_done = state.get("epochs_completed") or 0
    config.update({
        "epochs": epochs_done or config.get("epochs_planned"),
        "epochs_completed": epochs_done,
        "optimizer_steps": state.get("optimizer_steps"),
        "best_epoch": state.get("best_epoch"),
        "stopped_by_time_budget": bool(state.get("stopped_by_time_budget")) or killed_by_watchdog,
        "stopped_by_watchdog": killed_by_watchdog,
        "selected_checkpoint": f"weights/best.pt (from {best_src.name})",
        "train_seconds": train_seconds,
        "final_val_best": state.get("final_val_best") or {},
        "finished_utc": utc_now(),
    })
    write_json(out / "train-config.json", config)
    write_json(out / "model-card.json", {
        "tag": config["tag"], "base_model": config["base_model"], "train_seconds": train_seconds,
        "best_epoch": state.get("best_epoch"),
        "files": [{"name": "best.pt", "sha256": sha256_file(best), "bytes": best.stat().st_size}],
    })
    print(f"[train.py] done in {train_seconds / 60:.1f} min · epochs {epochs_done} · best epoch "
          f"{state.get('best_epoch')} · {best}", flush=True)
    if train_seconds > HARD_LIMIT_MIN * 60:
        print("[train.py] WARNING: train phase exceeded 60 minutes", file=sys.stderr)
        return 2
    return 0


def launch_ddp(args: argparse.Namespace, out: Path, t0: float, gpus: int) -> int:
    """Run the training in a child process (torchrun when gpus > 1); terminate it at --kill-min, then finalize."""
    import signal
    env = {**os.environ, "B09_T0": str(t0), "B09_LAUNCHER": "1"}
    if gpus > 1:
        cmd = [sys.executable, "-m", "torch.distributed.run", "--standalone", f"--nproc_per_node={gpus}",
               str(Path(__file__).resolve()), *args.argv]
    else:
        cmd = [sys.executable, str(Path(__file__).resolve()), *args.argv]
    print("[train.py] child:", " ".join(cmd), flush=True)
    proc = subprocess.Popen(cmd, env=env, start_new_session=True)
    deadline = t0 + args.kill_min * 60
    killed = False
    while proc.poll() is None:
        if time.time() >= deadline:
            killed = True
            print(f"[train.py] watchdog: {args.kill_min:.0f} min reached, terminating the DDP job", flush=True)
            os.killpg(proc.pid, signal.SIGTERM)
            try:
                proc.wait(timeout=30)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGKILL)
                proc.wait()
            break
        time.sleep(2)
    if proc.returncode not in (0, None) and not killed:
        return proc.returncode
    return finalize(out, t0, killed)


def cmd_train(args: argparse.Namespace) -> int:
    t0 = float(os.environ.get("B09_T0", time.time()))
    if args.dry_run:
        args.epochs, args.batch, args.workers = args.dry_run_epochs, min(args.batch, 8), 0
        args.out = args.out or WORK_DIR / "train-dryrun"
    out: Path = (args.out or DEFAULT_OUT).resolve()
    out.mkdir(parents=True, exist_ok=True)
    if not args.budget_min < args.kill_min <= HARD_LIMIT_MIN - 3:
        raise SystemExit(f"train.py: need --budget-min < --kill-min <= {HARD_LIMIT_MIN - 3:.0f} "
                         "(the last minutes are for copying best.pt and drawing curves)")
    device = resolve_device(args.device, args.dry_run)
    gpus = 0 if device == "cpu" else len(device.split(","))
    seed, seed_source = load_seed()
    tag = load_tag()
    os.environ.setdefault("STUDENT_TAG", tag)
    data_yaml = Path(args.data).resolve()
    if not data_yaml.is_file():
        raise SystemExit(f"train.py: {data_yaml} not found (run ai/train/prepare_data.py first)")

    # GPU: re-launch this script as a child (under torchrun when gpus > 1) so the launcher's watchdog
    # can terminate it at --kill-min and still finalize best.pt before 60 minutes.
    # B09_TEST_LAUNCHER=1 exercises the same path on CPU in a dry run.
    use_launcher = gpus >= 1 or os.environ.get("B09_TEST_LAUNCHER") == "1"
    if use_launcher and os.environ.get("B09_LAUNCHER") != "1" and "LOCAL_RANK" not in os.environ:
        return launch_ddp(args, out, t0, gpus)

    seed_everything(seed)
    if args.dry_run:
        data_yaml = make_subset(data_yaml, WORK_DIR / "dry-run-data", args.limit)

    from ultralytics import YOLO
    from ultralytics.utils import RANK

    is_main = RANK in {-1, 0}
    logger = TrainLogger(out, tag, t0, args.budget_min * 60, args.reserve_s, main=is_main)
    if is_main:
        write_json(out / "train-config.json", {
            "tag": tag,
            "base_model": Path(args.weights).name,
            "method": "finetune",
            "seed": seed,
            "seed_source": seed_source,
            "epochs": args.epochs,  # replaced by epochs_completed when training ends
            "epochs_planned": args.epochs,
            "batch_size": args.batch,
            "learning_rate": args.lr0,
            "optimizer": args.optimizer,
            "imgsz": args.imgsz,
            "image_size": args.imgsz,
            "gpus": gpus,
            "device": device,
            "ddp": gpus > 1,
            "conf_threshold": None,  # chosen from validation by eval_val.py
            "selected_checkpoint": "weights/best.pt",
            "checkpoint_selection": "best validation fitness (0.1·mAP50 + 0.9·mAP50-95) — validation split only",
            "classes": list(CLASS_NAMES),
            "dataset": str(data_yaml),
            "time_budget_min": args.budget_min,
            "watchdog_kill_min": args.kill_min,
            "dry_run": bool(args.dry_run),
            "started_utc": datetime.fromtimestamp(t0, timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        })

    model = YOLO(args.weights)
    logger.register(model)
    model.train(
        data=str(data_yaml), epochs=args.epochs, imgsz=args.imgsz, batch=args.batch, device=device,
        workers=args.workers, seed=seed, deterministic=True, optimizer=args.optimizer, lr0=args.lr0,
        cos_lr=True, patience=args.epochs, close_mosaic=max(1, min(10, args.epochs // 5)),
        cache=False if str(args.cache).lower() in {"false", "0", "none", ""} else args.cache,
        project=str(run_dir(out).parent), name=run_dir(out).name, exist_ok=True, plots=not args.dry_run, amp=not args.dry_run,
        verbose=True,
    )
    logger.save_state()
    if not is_main or os.environ.get("B09_LAUNCHER") == "1":
        return 0  # the launcher finalizes after every rank has exited
    return finalize(out, t0, killed_by_watchdog=False)


# --------------------------------------------------------------------------- validation (eval_val)

def default_eval_device() -> str:
    import torch
    return "0" if torch.cuda.is_available() else "cpu"


def predict_rows(model: Any, images: list[Path], model_name: str, tag: str, imgsz: int, device: str,
                 class_map: dict[int, str]) -> list[dict[str, Any]]:
    rows = []
    for image in images:
        t_send = utc_now()
        row: dict[str, Any] = {"tag": tag, "id": image.stem, "model": model_name, "request_id": uuid.uuid4().hex,
                               "x_upstream": f"local:{device}", "t_send": t_send}
        try:
            result = model.predict(str(image), imgsz=imgsz, conf=RAW_MIN_CONF, device=device, verbose=False,
                                   classes=sorted(class_map))[0]
            boxes = []
            for cls_id, conf, xyxy in zip(result.boxes.cls.tolist(), result.boxes.conf.tolist(),
                                          result.boxes.xyxy.tolist()):
                conf = round(float(conf), 4)
                if int(cls_id) in class_map and conf >= RAW_MIN_CONF:
                    boxes.append({"cls": class_map[int(cls_id)], "conf": conf,
                                  "xyxy": [round(float(v), 1) for v in xyxy]})
            row.update(t_recv=utc_now(), status=200, raw={"boxes": boxes, "imgsz": imgsz}, error=None)
        except Exception as exc:  # one bad image → answer null (counted as mismatch)
            row.update(t_recv=utc_now(), status=0, raw=None, error=f"{type(exc).__name__}: {exc}")
        row["truth"] = truth_counts(image)
        rows.append(row)
    return rows


def metrics_at(rows: list[dict[str, Any]], threshold: float) -> dict[str, Any]:
    return compute_metrics(
        (answer_from_boxes(r["raw"]["boxes"], threshold) if r.get("raw") else None, r["truth"]) for r in rows)


def choose_threshold(rows: list[dict[str, Any]]) -> tuple[float, list[dict[str, Any]]]:
    """Max status_agreement on validation; ties → smaller total abs count error → lower threshold."""
    sweep = []
    for thr in THRESHOLDS:
        m = metrics_at(rows, thr)
        sweep.append({"conf_threshold": thr, "status_agreement": m["status_agreement"], "agree": m["agree"],
                      "wape_car": m["wape_car"], "wape_bus": m["wape_bus"], "wape_truck": m["wape_truck"],
                      "abs_error_total": sum(m["abs_error"].values())})
    best = max(sweep, key=lambda s: (s["agree"], -s["abs_error_total"], -s["conf_threshold"]))
    return best["conf_threshold"], sweep


def cmd_eval(args: argparse.Namespace) -> int:
    if args.dry_run:
        args.out = args.out or WORK_DIR / "train-dryrun"
    out: Path = (args.out or DEFAULT_OUT).resolve()
    config_path = out / "train-config.json"
    config = json.loads(config_path.read_text(encoding="utf-8")) if config_path.is_file() else {}
    tag = load_tag()
    imgsz = int(args.imgsz or config.get("imgsz") or config.get("image_size") or 640)
    device = "cpu" if args.dry_run else (args.device or default_eval_device())
    data_yaml = Path(config.get("dataset") or args.data) if args.data == str(DEFAULT_DATA) else Path(args.data)
    images = split_images(load_dataset_yaml(data_yaml.resolve()), "val")
    if args.limit:
        images = images[:args.limit]
    if not images:
        raise SystemExit("train.py eval: no validation images")
    weights = Path(args.weights or out / "weights" / "best.pt")

    from ultralytics import YOLO
    trained = YOLO(str(weights))
    trained_rows = predict_rows(trained, images, "trained", tag, imgsz, device, dict(enumerate(CLASS_NAMES)))
    baseline = YOLO(args.baseline)
    baseline_rows = predict_rows(baseline, images, "baseline", tag, imgsz, device, BASELINE_COCO)

    # One conf_threshold, chosen on validation from the trained model; Baseline uses the same value.
    chosen, sweep = choose_threshold(trained_rows)
    threshold = float(args.conf) if args.conf is not None else chosen
    for row in trained_rows + baseline_rows:
        if row.get("raw") is not None:
            row["raw"]["conf_threshold"] = threshold
            row["answer"] = answer_from_boxes(row["raw"]["boxes"], threshold)
        else:
            row["answer"] = None
    order = ["tag", "id", "model", "request_id", "x_upstream", "t_send", "t_recv", "status", "raw", "answer",
             "truth", "error"]
    with (out / "val_predictions.jsonl").open("w", encoding="utf-8") as fh:
        for row in baseline_rows + trained_rows:
            fh.write(json.dumps({k: row.get(k) for k in order}, ensure_ascii=False) + "\n")

    results = {name: metrics_at_rows(rows)
               for name, rows in (("baseline", baseline_rows), ("trained", trained_rows))}
    summary = {
        "tag": tag, "split": "validation", "n_images": len(images), "conf_threshold": threshold, "imgsz": imgsz,
        "status_rules": "R1–R3 + G7 (R4 not used) · null answer = mismatch and 0 in WAPE",
        "baseline": results["baseline"], "trained": results["trained"],
        "delta_status_agreement": round1(Fraction(str(results["trained"]["status_agreement"]))
                                         - Fraction(str(results["baseline"]["status_agreement"]))),
        "threshold_sweep_trained": sweep, "created_utc": utc_now(),
    }
    write_json(out / "val-metrics.json", summary)
    config.update({"conf_threshold": threshold, "imgsz": imgsz, "image_size": imgsz,
                   "conf_threshold_source": f"validation ({len(images)} images), max status_agreement"})
    write_json(config_path, config)
    print(json.dumps({k: summary[k] for k in ("conf_threshold", "imgsz", "n_images", "delta_status_agreement")}))
    for name in ("baseline", "trained"):
        m = summary[name]
        print(f"{name:8s} status_agreement {m['status_agreement']} · wape_car {m['wape_car']} · "
              f"wape_bus {m['wape_bus']} · wape_truck {m['wape_truck']}")
    return 0


def metrics_at_rows(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return compute_metrics((r.get("answer"), r["truth"]) for r in rows)


def cmd_recompute(args: argparse.Namespace) -> int:
    rows: dict[str, list[dict[str, Any]]] = {}
    for line in Path(args.file).read_text(encoding="utf-8").splitlines():
        if line.strip():
            row = json.loads(line)
            rows.setdefault(row["model"], []).append(row)
    for name, items in sorted(rows.items()):
        m = metrics_at_rows(items)
        print(json.dumps({"model": name, **{k: m[k] for k in ("n", "status_agreement", "wape_car", "wape_bus",
                                                                "wape_truck")}}))
    return 0


# --------------------------------------------------------------------------- CLI

def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] not in {"train", "eval", "recompute", "selftest", "-h", "--help"}:
        argv.insert(0, "train")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("train", help="fine-tune yolo11s.pt (1 GPU, stops before 60 minutes)")
    p.add_argument("--data", default=str(DEFAULT_DATA), help="dataset.yaml written by prepare_data.py")
    p.add_argument("--weights", default="yolo11s.pt")
    p.add_argument("--out", type=Path, default=None, help=f"output dir (default {DEFAULT_OUT})")
    p.add_argument("--epochs", type=int, default=50)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=32, help="batch size (1 GPU)")
    p.add_argument("--lr0", type=float, default=0.001)
    p.add_argument("--optimizer", default="AdamW")
    p.add_argument("--device", default=None, help="1 CUDA id, default 0 (CPU only with --dry-run)")
    p.add_argument("--workers", type=int, default=8)
    p.add_argument("--cache", default=False, help="ultralytics cache: False | ram | disk")
    p.add_argument("--budget-min", type=float, default=52.0, help="epoch guard: no new epoch past this (min)")
    p.add_argument("--kill-min", type=float, default=56.0, help="watchdog: terminate DDP job here (min, <= 57)")
    p.add_argument("--reserve-s", type=float, default=180.0, help="seconds kept for final val/copy/plots")
    p.add_argument("--dry-run", action="store_true", help="CPU · 1 epoch · --limit images per split")
    p.add_argument("--limit", type=int, default=8)
    p.add_argument("--dry-run-epochs", type=int, default=1, help="epochs in --dry-run (to exercise the time guard)")
    p.set_defaults(func=cmd_train)

    p = sub.add_parser("eval", help="Baseline vs trained on validation; pick conf_threshold (eval_val)")
    p.add_argument("--data", default=str(DEFAULT_DATA))
    p.add_argument("--weights", default=None, help="trained weights (default <out>/weights/best.pt)")
    p.add_argument("--baseline", default="yolo11s.pt")
    p.add_argument("--out", type=Path, default=None)
    p.add_argument("--imgsz", type=int, default=None, help="default: imgsz in train-config.json")
    p.add_argument("--device", default=None)
    p.add_argument("--conf", type=float, default=None, help="fix the threshold instead of choosing it")
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--dry-run", action="store_true")
    p.set_defaults(func=cmd_eval)

    p = sub.add_parser("recompute", help="recompute metrics from val_predictions.jsonl")
    p.add_argument("--file", default=str(DEFAULT_OUT / "val_predictions.jsonl"))
    p.set_defaults(func=cmd_recompute)

    p = sub.add_parser("selftest", help="check metrics against the worked example")
    p.set_defaults(func=cmd_selftest)

    args = parser.parse_args(argv)
    args.argv = argv
    if getattr(args, "dry_run", False) and getattr(args, "limit", 0) == 0:
        args.limit = 8
    return int(args.func(args) or 0)


if __name__ == "__main__":
    raise SystemExit(main())
