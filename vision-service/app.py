"""YOLO/OpenCV inference service for the Smart Traffic Signal Optimizer.

This service analyzes camera frames only. It never controls traffic hardware.
"""

from __future__ import annotations

import os
from functools import lru_cache
from secrets import compare_digest
from typing import Literal

import cv2
import numpy as np
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field
from ultralytics import YOLO

MAX_IMAGE_BYTES = 12 * 1024 * 1024
VEHICLE_CLASS_IDS = {2, 3, 5, 7}  # COCO: car, motorcycle, bus, truck
LABELS = {2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}

app = FastAPI(
    title="Traffic Vision Inference API",
    version="1.0.0",
    description="YOLO and OpenCV frame analysis. This API does not control signals.",
)


class Detection(BaseModel):
    label: Literal["car", "motorcycle", "bus", "truck"]
    confidence: float = Field(ge=0, le=1)
    box: tuple[float, float, float, float]


class DetectionResponse(BaseModel):
    model: str
    lanes: int
    density: Literal["low", "moderate", "high"]
    frame_width: int
    frame_height: int
    detections: list[Detection]


def require_token(authorization: str | None = Header(default=None)) -> None:
    expected = os.environ.get("VISION_API_TOKEN")
    if not expected:
        raise HTTPException(status_code=503, detail="Vision API token is not configured")
    if not authorization or not compare_digest(authorization, f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="Unauthorized")


@lru_cache(maxsize=1)
def get_model() -> YOLO:
    # First startup downloads the official Ultralytics nano checkpoint unless
    # YOLO_MODEL points at a locally provisioned model file.
    return YOLO(os.environ.get("YOLO_MODEL", "yolov8n.pt"))


def density_label(vehicle_count: int, lanes: int) -> str:
    per_lane = vehicle_count / max(1, lanes)
    if per_lane < 4:
        return "low"
    if per_lane < 9:
        return "moderate"
    return "high"


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "yolo-opencv", "signal_control": "disabled"}


@app.post("/detect", response_model=DetectionResponse, dependencies=[Depends(require_token)])
async def detect_frame(
    file: UploadFile = File(...),
    lanes: int = 3,
) -> DetectionResponse:
    if not 1 <= lanes <= 12:
        raise HTTPException(status_code=422, detail="lanes must be between 1 and 12")
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Use a JPEG, PNG, or WebP frame")

    payload = await file.read(MAX_IMAGE_BYTES + 1)
    if not payload or len(payload) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image is empty or exceeds 12 MB")

    encoded = np.frombuffer(payload, dtype=np.uint8)
    frame = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=422, detail="Could not decode image frame")
    height, width = frame.shape[:2]
    if width > 8192 or height > 8192:
        raise HTTPException(status_code=413, detail="Image dimensions exceed 8192 pixels")

    model = get_model()
    threshold = float(os.environ.get("YOLO_CONFIDENCE", "0.35"))
    results = model.predict(frame, classes=sorted(VEHICLE_CLASS_IDS), conf=threshold, verbose=False)
    detections: list[Detection] = []
    for box in results[0].boxes:
        class_id = int(box.cls.item())
        if class_id not in LABELS:
            continue
        x1, y1, x2, y2 = (float(value) for value in box.xyxy[0].tolist())
        detections.append(
            Detection(
                label=LABELS[class_id],
                confidence=float(box.conf.item()),
                box=(x1 / width, y1 / height, (x2 - x1) / width, (y2 - y1) / height),
            )
        )

    return DetectionResponse(
        model=os.environ.get("YOLO_MODEL", "yolov8n.pt"),
        lanes=lanes,
        density=density_label(len(detections), lanes),
        frame_width=width,
        frame_height=height,
        detections=detections,
    )
