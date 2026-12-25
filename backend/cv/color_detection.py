"""Guided 3x3 image sampling and practical sticker colour classification."""
from __future__ import annotations

import cv2
import numpy as np

MAX_IMAGE_BYTES = 12 * 1024 * 1024
COLORS = {
    "white": (245, 245, 245), "yellow": (235, 205, 25),
    "red": (205, 35, 35), "orange": (235, 115, 20),
    "green": (25, 145, 65), "blue": (30, 85, 195),
}


def decode_image(data: bytes) -> np.ndarray:
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise ValueError("Image must be non-empty and no larger than 12 MB")
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None or image.size == 0:
        raise ValueError("Uploaded file is not a readable image")
    h, w = image.shape[:2]
    if min(h, w) < 90 or max(h, w) > 8192 or h * w > 24_000_000:
        raise ValueError("Image dimensions must be at least 90 pixels, no larger than 8192 per side or 24 megapixels")
    return image


def sample_grid(image: np.ndarray) -> list[dict]:
    """Input is a square crop containing exactly the visible 3x3 guide."""
    h, w = image.shape[:2]
    if min(h, w) < 90:
        raise ValueError("Scanning crop is too small")
    # Support square scanner crops; non-square inputs use their centered square.
    side = min(h, w)
    y0, x0 = (h - side) // 2, (w - side) // 2
    image = image[y0:y0 + side, x0:x0 + side]
    result = []
    for row in range(3):
        for col in range(3):
            # Central 50% of each cell avoids borders, grid lines and gaps.
            xa, xb = int((col + .25) * side / 3), int((col + .75) * side / 3)
            ya, yb = int((row + .25) * side / 3), int((row + .75) * side / 3)
            pixels = image[ya:yb, xa:xb].reshape(-1, 3)
            bgr = np.median(pixels, axis=0).astype(np.uint8)
            rgb = bgr[::-1].copy()
            hsv = cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2HSV)[0, 0]
            lab = cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2LAB)[0, 0]
            label, confidence = classify_rgb(rgb)
            result.append({"index": row * 3 + col, "row": row, "col": col,
                           "rgb": [int(v) for v in rgb], "bgr": [int(v) for v in bgr],
                           "hsv": [int(v) for v in hsv], "lab": [int(v) for v in lab],
                           "color": label, "confidence": round(confidence, 3)})
    return result


def classify_rgb(rgb) -> tuple[str, float]:
    """Exposure-tolerant preliminary classification in Lab chroma/RGB chromaticity."""
    pixel = np.uint8([[list(rgb)]])
    lab = cv2.cvtColor(pixel, cv2.COLOR_RGB2LAB)[0, 0].astype(float)
    values = np.asarray(rgb, dtype=float)
    feature = np.concatenate((lab[1:], values / max(values.sum(), 1.0) * 255.0))
    refs = {}
    for name, ref in COLORS.items():
        ref_lab = cv2.cvtColor(np.uint8([[ref]]), cv2.COLOR_RGB2LAB)[0, 0].astype(float)
        ref_rgb = np.asarray(ref, dtype=float)
        refs[name] = np.concatenate((ref_lab[1:], ref_rgb / ref_rgb.sum() * 255.0))
    distances = sorted((float(np.linalg.norm(feature - v)), k) for k, v in refs.items())
    d1, name = distances[0]
    d2 = distances[1][0]
    return name, max(0.0, min(1.0, (d2 - d1) / max(d2, 1.0)))
