"""RoadCount FastAPI inference worker with per-process micro-batching."""
from __future__ import annotations

import asyncio
import io
import os
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Any

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

# c1: MAX_BATCH=1 (one image per model call) · c2/c3: micro-batching (lesson default 32 images, 5 ms wait).
MAX_BATCH = max(1, int(os.getenv("MAX_BATCH", "32")))
BATCH_WAIT_SECONDS = max(0.0, float(os.getenv("BATCH_WAIT_MS", "5"))) / 1000.0
RAW_CONFIDENCE = 0.10
CLASS_NAMES = ("car", "bus", "truck")


@dataclass
class Job:
    payload: Image.Image
    future: asyncio.Future[dict[str, Any]]
    model_kind: str


class BatchWorker:
    """Collect requests briefly, then run one Ultralytics prediction call."""

    def __init__(self) -> None:
        self.queue: asyncio.Queue[Job] = asyncio.Queue()
        self.task: asyncio.Task[None] | None = None
        self.models: dict[str, Any] = {}
        self.model_name = os.getenv("MODEL_PATH", "best.pt")
        self.baseline_model_name = os.getenv("BASELINE_MODEL_PATH", "yolo11s.pt")
        self.device = os.getenv("DEVICE", "")
        # conf_threshold and imgsz are the values chosen on validation (train-config.json); cluster.sh passes them.
        self.conf_threshold = float(os.getenv("CONF_THRESHOLD", "0.25"))
        if not 0.10 <= self.conf_threshold <= 0.90:
            raise ValueError("CONF_THRESHOLD must be between 0.10 and 0.90")
        self.imgsz = int(os.getenv("IMGSZ", "640"))

    async def start(self) -> None:
        # Load both checkpoints and run one warm-up prediction before serving, so the first
        # measured requests do not pay the model load / CUDA init cost.
        await asyncio.to_thread(self._warmup)
        self.task = asyncio.create_task(self._run())

    def _warmup(self) -> None:
        blank = Image.new("RGB", (self.imgsz, self.imgsz))
        for kind in ("custom", "baseline"):
            options: dict[str, Any] = {"conf": RAW_CONFIDENCE, "verbose": False, "imgsz": self.imgsz}
            if self.device:
                options["device"] = self.device
            self._load_model(kind).predict(source=[blank], **options)

    async def stop(self) -> None:
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass

    @staticmethod
    def decode(payload: bytes) -> Image.Image:
        """Decode per request, so one bad upload cannot fail the other images of its micro-batch."""
        try:
            image = Image.open(io.BytesIO(payload)).convert("RGB")
            image.load()
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
            raise ValueError("invalid image") from exc
        return image

    async def submit(self, payload: bytes, model_kind: str) -> dict[str, Any]:
        image = await asyncio.to_thread(self.decode, payload)
        future: asyncio.Future[dict[str, Any]] = asyncio.get_running_loop().create_future()
        await self.queue.put(Job(image, future, model_kind))
        return await future

    def _load_model(self, model_kind: str) -> Any:
        if model_kind not in self.models:
            from ultralytics import YOLO

            path = self.baseline_model_name if model_kind == "baseline" else self.model_name
            self.models[model_kind] = YOLO(path)
        return self.models[model_kind]

    async def _run(self) -> None:
        while True:
            first = await self.queue.get()
            batch = [first]
            deadline = asyncio.get_running_loop().time() + BATCH_WAIT_SECONDS
            while len(batch) < MAX_BATCH:
                remaining = deadline - asyncio.get_running_loop().time()
                if remaining <= 0:
                    break
                try:
                    batch.append(await asyncio.wait_for(self.queue.get(), timeout=remaining))
                except asyncio.TimeoutError:
                    break
            # Keep a batch homogeneous when baseline and trained requests overlap.
            for index in range(len(batch) - 1, 0, -1):
                if batch[index].model_kind != first.model_kind:
                    await self.queue.put(batch.pop(index))
            try:
                outputs = await asyncio.to_thread(self._predict, batch)
                for job, result in zip(batch, outputs):
                    if not job.future.done():
                        job.future.set_result(result)
            except Exception as exc:
                for job in batch:
                    if not job.future.done():
                        job.future.set_exception(exc)

    def _predict(self, batch: list[Job]) -> list[dict[str, Any]]:
        model = self._load_model(batch[0].model_kind)
        images: list[Image.Image] = [job.payload for job in batch]

        started = time.perf_counter()
        options: dict[str, Any] = {"conf": RAW_CONFIDENCE, "verbose": False, "imgsz": self.imgsz}
        if self.device:
            options["device"] = self.device
        predictions = model.predict(source=images, **options)
        model_ms = (time.perf_counter() - started) * 1000
        results: list[dict[str, Any]] = []

        # COCO IDs for yolo11s.pt; custom 3-class models use IDs 0, 1, 2.
        names = getattr(model, "names", {})
        baseline = batch[0].model_kind == "baseline"
        coco_to_class = {2: "car", 5: "bus", 7: "truck"}
        name_to_class = {name.lower(): name for name in CLASS_NAMES}
        for image, prediction in zip(images, predictions):
            boxes: list[dict[str, Any]] = []
            counts = {name: 0 for name in CLASS_NAMES}
            for box in prediction.boxes:
                class_id = int(box.cls.item())
                if baseline:
                    cls_name = coco_to_class.get(class_id)
                else:
                    raw_name = names.get(class_id, str(class_id)) if isinstance(names, dict) else names[class_id]
                    cls_name = name_to_class.get(str(raw_name).lower())
                    if cls_name is None and class_id in range(3):
                        cls_name = CLASS_NAMES[class_id]
                if cls_name is None:
                    continue
                confidence = round(float(box.conf.item()), 4)  # answer counts the same 4-decimal conf as raw
                if confidence < RAW_CONFIDENCE:
                    continue
                xyxy = [int(round(float(coord))) for coord in box.xyxy[0].tolist()]
                boxes.append({"cls": cls_name, "conf": confidence, "xyxy": xyxy})
                if confidence >= self.conf_threshold:
                    counts[cls_name] += 1
            results.append(
                {
                    "server": os.getenv("SERVER_ID", f"gpu{os.getenv('CUDA_VISIBLE_DEVICES', '0')}-{os.getenv('PORT', '8101')}"),
                    "batch_size": len(batch),
                    "model_ms": round(model_ms, 3),
                    "image": {"width": image.width, "height": image.height},
                    "raw": {"boxes": boxes, "conf_threshold": self.conf_threshold, "imgsz": self.imgsz},
                    "answer": counts,
                }
            )
        return results


worker = BatchWorker()


@asynccontextmanager
async def lifespan(_: FastAPI):
    await worker.start()
    try:
        yield
    finally:
        await worker.stop()


app = FastAPI(title="RoadCount inference", lifespan=lifespan)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/v1/detect")
async def detect(
    file: UploadFile = File(...),
    x_model: str | None = Header(default=None, alias="X-Model"),
    x_item_id: str | None = Header(default=None, alias="X-Item-Id"),
) -> dict[str, Any]:
    # X-Model selects the baseline checkpoint; the default request uses the trained model.
    if x_model and x_model != "baseline":
        raise HTTPException(status_code=400, detail="unsupported X-Model")
    model_kind = "baseline" if x_model == "baseline" else "custom"
    del x_item_id
    payload = await file.read()
    if not payload:
        raise HTTPException(status_code=400, detail="empty image")
    try:
        result = await worker.submit(payload, model_kind)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="invalid image") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="inference failed") from exc
    return result
