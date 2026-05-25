"""
routes/predict.py
FastAPI router for:
  POST /predict       — run inference + Grad-CAM
  GET  /history       — last 20 predictions
  DELETE /history     — clear history
"""

import os
import uuid
import logging
from datetime import datetime
from io import BytesIO
from collections import deque

from fastapi import APIRouter, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from PIL import Image

from model import get_model

logger = logging.getLogger(__name__)

router = APIRouter()

# In-memory prediction history (last 20 entries)
_history: deque[dict] = deque(maxlen=20)


# ── Helpers ──────────────────────────────────────────────────────────────────

def _read_image(file: UploadFile) -> Image.Image:
    """Validate and open uploaded file as a PIL image."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Uploaded file must be an image (JPEG, PNG, etc.).",
        )
    contents = file.file.read()
    try:
        return Image.open(BytesIO(contents)).convert("RGB")
    except Exception as exc:
        raise HTTPException(
            status_code=422, detail=f"Cannot decode image: {exc}"
        ) from exc


# ── Routes ───────────────────────────────────────────────────────────────────

@router.post("/predict")
async def predict(file: UploadFile = File(...)):
    """
    Run skin-cancer classification + Grad-CAM on an uploaded image.

    Returns
    -------
    JSON with:
      id, prediction, confidence, heatmap_base64, heatmap_url, timestamp
    """
    image = _read_image(file)
    model = get_model()

    try:
        result = model.predict(image)
    except Exception as exc:
        logger.exception("Prediction failed")
        raise HTTPException(status_code=500, detail=f"Prediction failed: {exc}") from exc

    entry = {
        "id": str(uuid.uuid4()),
        "prediction": result["prediction"],
        "confidence": result["confidence"],
        "heatmap_base64": result.get("heatmap_base64"),
        "heatmap_url": result.get("heatmap_url"),
        "filename": file.filename,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }

    # Save to history (without the base64 blob to keep it lean)
    history_entry = {k: v for k, v in entry.items() if k != "heatmap_base64"}
    _history.appendleft(history_entry)

    return JSONResponse(content=entry)


@router.get("/history")
async def get_history():
    """Return the last 20 predictions (no base64 payloads)."""
    return JSONResponse(content=list(_history))


@router.delete("/history")
async def clear_history():
    """Wipe the in-memory prediction history."""
    _history.clear()
    return JSONResponse(content={"message": "History cleared."})
