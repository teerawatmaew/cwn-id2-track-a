#!/usr/bin/env python3
"""Prepare the vehicles-q0x2v annotations as a deterministic 3-class YOLO set.

The source split named ``test`` is deliberately excluded from discovery and is
never read, copied, or used for split/threshold/model selection. By default the
source is ``ai/train/vehicles-q0x2v``; pass another directory with ``--source``.
"""

from __future__ import annotations

import argparse
import json
import hashlib
import os
import random
import shutil
import sys
from collections import Counter
from pathlib import Path
from typing import Any

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
# Francesco/vehicles-q0x2v source category IDs -> RoadCount class IDs.
CATEGORY_TO_CLASS = {
    5: 0,  # car
    1: 1, 3: 1, 4: 1, 7: 1,  # bus
    2: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 2,  # truck
}
CLASS_NAMES = ("car", "bus", "truck")
TRAIN_COUNT = 2634
VALIDATION_COUNT = 458


def load_common() -> tuple[int, Any]:
    """Load the project nonce-derived seed and ordering from sibling common.py."""
    try:
        from common import ORDER, SEED  # type: ignore
    except ImportError as exc:
        raise SystemExit(
            "ai/train/common.py must define nonce-derived SEED and ORDER before preparation"
        ) from exc
    return int(SEED), ORDER


def order_key(path: Path, order: Any) -> tuple[Any, ...]:
    """Honor ORDER when it is a filename ordering; otherwise use the seeded RNG."""
    if isinstance(order, dict):
        value = order.get(path.name, order.get(path.stem))
        if value is not None:
            return (0, value, path.as_posix())
    if isinstance(order, (list, tuple)):
        try:
            return (0, order.index(path.name), path.as_posix())
        except ValueError:
            try:
                return (0, order.index(path.stem), path.as_posix())
            except ValueError:
                pass
    return (1, path.as_posix())


def discover_images(source: Path) -> list[Path]:
    """Find images only under source train/valid/validation directories."""
    roots: list[Path] = []
    for split in ("train", "valid", "validation"):
        for candidate in (source / split, source / "images" / split):
            if candidate.is_dir() and candidate not in roots:
                roots.append(candidate)
    # Support a flat images directory, but never recurse into a test directory.
    if not roots:
        flat = source / "images"
        if flat.is_dir():
            roots = [flat]
    images = {
        p for root in roots for p in root.rglob("*")
        if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES
        and not any(part.lower() in {"test", "testing"} for part in p.relative_to(source).parts)
    }
    return sorted(images, key=lambda p: p.as_posix().casefold())


def find_label(image: Path, source: Path) -> Path:
    """Resolve common Roboflow YOLO layout variants without entering test."""
    rel = image.relative_to(source)
    candidates = [image.with_suffix(".txt")]
    parts = list(rel.parts)
    for i, part in enumerate(parts):
        if part.lower() == "images":
            label_parts = parts.copy()
            label_parts[i] = "labels"
            candidates.append(source.joinpath(*label_parts).with_suffix(".txt"))
        elif part.lower() in {"train", "valid", "validation"}:
            label_parts = parts.copy()
            label_parts[i] = "labels"
            candidates.append(source.joinpath(*label_parts).with_suffix(".txt"))
    for path in candidates:
        if path.is_file() and not any(p.lower() in {"test", "testing"} for p in path.relative_to(source).parts):
            return path
    return candidates[0]


def convert_yolo_label(path: Path) -> tuple[list[str], Counter[int]]:
    lines: list[str] = []
    counts: Counter[int] = Counter()
    if not path.is_file():
        return lines, counts
    for line_no, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip():
            continue
        fields = raw.split()
        try:
            source_id = int(float(fields[0]))
            coords = [float(value) for value in fields[1:5]]
        except (ValueError, IndexError) as exc:
            raise ValueError(f"Invalid YOLO annotation {path}:{line_no}") from exc
        if source_id not in CATEGORY_TO_CLASS:
            # Ignore source classes outside the 13-category RoadCount mapping.
            continue
        if len(coords) != 4 or not all(0.0 <= x <= 1.0 for x in coords):
            raise ValueError(f"Expected normalized YOLO box at {path}:{line_no}")
        class_id = CATEGORY_TO_CLASS[source_id]
        lines.append(f"{class_id} " + " ".join(f"{x:.8g}" for x in coords))
        counts[class_id] += 1
    return lines, counts


def convert_coco(source: Path, images: list[Path]) -> dict[Path, tuple[list[str], Counter[int]]] | None:
    """If a COCO instances JSON exists, convert its boxes using the same map."""
    json_files = [p for p in source.glob("*.json") if "test" not in p.stem.lower()]
    json_files += [p for p in (source / "annotations").glob("*.json") if "test" not in p.stem.lower()] if (source / "annotations").is_dir() else []
    coco_path = next((p for p in json_files if "instances" in p.name.lower() or "train" in p.name.lower()), None)
    if coco_path is None:
        return None
    data = json.loads(coco_path.read_text(encoding="utf-8"))
    image_by_name = {p.name: p for p in images}
    dimensions = {int(row["id"]): (row["file_name"], int(row["width"]), int(row["height"])) for row in data.get("images", [])}
    result: dict[Path, tuple[list[str], Counter[int]]] = {p: ([], Counter()) for p in images}
    for ann in data.get("annotations", []):
        meta = dimensions.get(int(ann["image_id"]))
        source_id = int(ann["category_id"])
        if meta is None or source_id not in CATEGORY_TO_CLASS:
            continue
        file_name, width, height = meta
        image = image_by_name.get(Path(file_name).name)
        if image is None or width <= 0 or height <= 0:
            continue
        x, y, w, h = (float(v) for v in ann["bbox"])
        if w <= 0 or h <= 0:
            continue
        box = (max(0.0, min(1.0, (x + w / 2) / width)), max(0.0, min(1.0, (y + h / 2) / height)), min(1.0, w / width), min(1.0, h / height))
        class_id = CATEGORY_TO_CLASS[source_id]
        lines, counts = result[image]
        lines.append(f"{class_id} " + " ".join(f"{v:.8g}" for v in box))
        counts[class_id] += 1
    return result


def prepare(source: Path, output: Path, results: Path) -> None:
    seed, order = load_common()
    # The published HF dataset is parquet-backed. Materialize only its public
    # train and validation splits; never request or iterate its test split.
    # Images are written with their ORIGINAL bytes (no re-encode) so the
    # sha256 in split.json is the sha256 of the dataset's own image file.
    if not source.exists():
        try:
            from datasets import Image as HFImage, load_dataset  # type: ignore
            from PIL import Image as PILImage
        except Exception as exc:
            raise SystemExit(f"Cannot load Francesco/vehicles-q0x2v; install ai/train/requirements.txt: {exc}") from exc
        import io
        for split in ("train", "validation"):
            try:
                # data_files limits the download to this split's parquet: the test parquet is never fetched.
                rows = load_dataset("Francesco/vehicles-q0x2v", split=split,
                                    data_files={split: f"data/{split}-*.parquet"})
            except Exception as exc:
                raise SystemExit(f"Cannot load Francesco/vehicles-q0x2v split {split}: {exc}") from exc
            rows = rows.cast_column("image", HFImage(decode=False))
            image_dir = source / split / "images"
            label_dir = source / split / "labels"
            image_dir.mkdir(parents=True, exist_ok=True)
            label_dir.mkdir(parents=True, exist_ok=True)
            for row in rows:
                data = row["image"].get("bytes")
                if data is None and row["image"].get("path"):
                    data = Path(row["image"]["path"]).read_bytes()
                with PILImage.open(io.BytesIO(data)) as probe:
                    width, height = probe.size
                    suffix = ".png" if (probe.format or "").upper() == "PNG" else ".jpg"
                # image_id restarts at 0 in every split: prefix it so ids are unique across train and val.
                stem = f"{'train' if split == 'train' else 'val'}_{int(row['image_id']):06d}"
                (image_dir / f"{stem}{suffix}").write_bytes(data)
                labels: list[str] = []
                for category, bbox in zip(row["objects"]["category"], row["objects"]["bbox"]):
                    source_id = int(category)
                    if source_id not in CATEGORY_TO_CLASS:
                        continue
                    x, y, w, h = (float(value) for value in bbox)
                    if w <= 0 or h <= 0:
                        continue
                    cx = min(1.0, max(0.0, (x + w / 2) / width))
                    cy = min(1.0, max(0.0, (y + h / 2) / height))
                    labels.append(f"{source_id} {cx:.8g} {cy:.8g} {min(1.0, w / width):.8g} {min(1.0, h / height):.8g}")
                (label_dir / f"{stem}.txt").write_text("\n".join(labels) + ("\n" if labels else ""), encoding="utf-8")

    images = discover_images(source)
    if len(images) < TRAIN_COUNT + VALIDATION_COUNT:
        raise SystemExit(f"Need at least {TRAIN_COUNT + VALIDATION_COUNT} eligible train/validation images; found {len(images)}")

    coco = convert_coco(source, images)
    label_data: dict[Path, tuple[list[str], Counter[int]]] = {}
    if coco is None:
        for image in images:
            label_data[image] = convert_yolo_label(find_label(image, source))
    else:
        label_data = coco

    # ORDER may specify an explicit filename permutation; otherwise SEED gives
    # a stable permutation. Only the non-test source pool participates.
    # Respect the dataset's named splits when present. Otherwise use one
    # nonce-seeded permutation of the eligible non-test pool.
    train_roots = [source / "train" / "images", source / "images" / "train"]
    val_roots = [source / "validation" / "images", source / "valid" / "images", source / "images" / "validation", source / "images" / "valid"]
    train_set = {p for root in train_roots if root.is_dir() for p in root.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES}
    val_set = {p for root in val_roots if root.is_dir() for p in root.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES}
    if len(train_set) == TRAIN_COUNT and len(val_set) == VALIDATION_COUNT:
        partitions = {"train": sorted(train_set), "validation": sorted(val_set)}
    else:
        random.Random(seed).shuffle(images)
        selected = images[:TRAIN_COUNT + VALIDATION_COUNT]
        partitions = {"train": selected[:TRAIN_COUNT], "validation": selected[TRAIN_COUNT:]}

    # Rebuild only the generated output tree; source files (especially test)
    # are read-only and never considered for model or threshold selection.
    for split, split_images in partitions.items():
        image_out = output / split / "images"
        label_out = output / split / "labels"
        image_out.mkdir(parents=True, exist_ok=True)
        label_out.mkdir(parents=True, exist_ok=True)
        for image in split_images:
            target_name = image.name
            shutil.copy2(image, image_out / target_name)
            lines, _ = label_data[image]
            (label_out / f"{image.stem}.txt").write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")

    split_counts = {
        split: {
            "images": len(split_images),
            "boxes": {name: sum(label_data[p][1][i] for p in split_images) for i, name in enumerate(CLASS_NAMES)},
        }
        for split, split_images in partitions.items()
    }
    manifest = {
        "source": "Francesco/vehicles-q0x2v",
        "seed": seed,
        "class_names": list(CLASS_NAMES),
        "source_category_to_class": {str(k): CLASS_NAMES[v] for k, v in CATEGORY_TO_CLASS.items()},
        "splits": {"train": TRAIN_COUNT, "validation": VALIDATION_COUNT},
        "train": [{"id": p.stem, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in partitions["train"]],
        "val": [{"id": p.stem, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in partitions["validation"]],
        "counts": split_counts,
        "test_used": False,
    }
    output.mkdir(parents=True, exist_ok=True)
    results.mkdir(parents=True, exist_ok=True)
    (results / "split.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    class_map = {
        "dataset": "Francesco/vehicles-q0x2v",
        "raw_to_train": {str(k): {"id": v, "name": CLASS_NAMES[v]} for k, v in sorted(CATEGORY_TO_CLASS.items())},
        "train_classes": {str(i): name for i, name in enumerate(CLASS_NAMES)},
        "discarded": "every other objects.category value (e.g. 0, the 'vehicles' super-category)",
    }
    (results / "class-map.json").write_text(json.dumps(class_map, indent=2) + "\n", encoding="utf-8")
    (output / "dataset.yaml").write_text(
        "path: " + str(output.resolve()) + "\n"
        "train: train/images\nval: validation/images\n"
        "names:\n  0: car\n  1: bus\n  2: truck\n", encoding="utf-8"
    )
    card = [
        "# RoadCount training data card", "",
        "Source: `Francesco/vehicles-q0x2v` (eligible train/validation pool only).",
        "The source test split was excluded and was not read.", "",
        "| Split | Images | Car boxes | Bus boxes | Truck boxes |",
        "|---|---:|---:|---:|---:|",
    ]
    for split, values in split_counts.items():
        boxes = values["boxes"]
        card.append(f"| {split} | {values['images']} | {boxes['car']} | {boxes['bus']} | {boxes['truck']} |")
    (results / "DATA-CARD.md").write_text("\n".join(card) + "\n", encoding="utf-8")
    print(json.dumps(manifest, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    hw_home = Path(os.environ.get("HW_HOME", Path.home() / "hw")).expanduser()
    parser.add_argument("--source", type=Path, default=hw_home / "data" / "vehicles-q0x2v",
                        help="raw train/validation download (outside ~/hw/results)")
    parser.add_argument("--output", type=Path, default=hw_home / "data" / "roadcount",
                        help="3-class YOLO dataset + dataset.yaml (outside ~/hw/results)")
    parser.add_argument("--results", type=Path, default=hw_home / "results" / "train",
                        help="split.json · class-map.json · DATA-CARD.md")
    args = parser.parse_args()
    try:
        prepare(args.source.resolve(), args.output.resolve(), args.results.resolve())
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"prepare_data: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc


if __name__ == "__main__":
    main()
