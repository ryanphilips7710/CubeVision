"""CubeVision stateless API: guided image sampling, facelet validation and solving."""
import os
from typing import Literal

import cv2
import numpy as np
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from cv.color_detection import decode_image, sample_grid

try:
    import kociemba
except ImportError:  # Keep health and scanning usable when solver dependency is absent.
    kociemba = None

app = FastAPI(title="CubeVision API", version="1.0.0")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False,
                   allow_methods=["GET", "POST"], allow_headers=["*"])
FACE_ORDER = "URFDLB"
FACE_NAMES = {"U": "Up", "R": "Right", "F": "Front", "D": "Down", "L": "Left", "B": "Back"}


class SolveRequest(BaseModel):
    facelets: str = Field(min_length=54, max_length=54)


class FaceSamples(BaseModel):
    face: Literal["Up", "Down", "Front", "Back", "Left", "Right"]
    samples: list[dict] = Field(min_length=9, max_length=9)


class ClassifyRequest(BaseModel):
    faces: list[FaceSamples] = Field(min_length=6, max_length=6)


@app.get("/")
def home():
    return {"message": "CubeVision API", "status": "running"}


@app.get("/health")
def health():
    return {"status": "healthy", "solver_available": kociemba is not None}


@app.post("/upload-face")
async def upload_face(face: str = Form(...), image: UploadFile = File(...)):
    if face not in FACE_NAMES.values():
        raise HTTPException(status_code=400, detail="Invalid cube face")
    if image.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(status_code=415, detail="Only JPEG, PNG and WebP images are accepted")
    data = await image.read(12 * 1024 * 1024 + 1)
    try:
        decoded = decode_image(data)
        samples = sample_grid(decoded)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"face": face, "samples": samples, "count": len(samples)}


@app.post("/classify-cube")
def classify_cube(request: ClassifyRequest):
    by_face = {item.face: sorted(item.samples, key=lambda sample: int(sample.get("index", -1))) for item in request.faces}
    if len(by_face) != 6:
        raise HTTPException(status_code=422, detail="Provide each of the six faces exactly once")
    if any([int(sample.get("index", -1)) for sample in samples] != list(range(9)) for samples in by_face.values()):
        raise HTTPException(status_code=422, detail="Each face must contain sticker indices 0 through 8 exactly once")
    def lab_of(sample):
        if sample.get("lab") is not None:
            return np.asarray(sample["lab"], dtype=np.float32)
        rgb = sample.get("rgb")
        if rgb is None:
            return None
        return cv2.cvtColor(np.uint8([[rgb]]), cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)

    def feature_of(sample):
        lab = lab_of(sample)
        rgb = sample.get("rgb")
        if lab is None or rgb is None:
            return None
        rgb = np.asarray(rgb, dtype=np.float32)
        # Opponent chroma plus normalized RGB reduces sensitivity to exposure changes
        # between separately captured faces while retaining useful colour separation.
        chromaticity = rgb / max(float(rgb.sum()), 1.0) * 255.0
        return np.concatenate((lab[1:], chromaticity)).astype(np.float32)

    centers = {letter: by_face[FACE_NAMES[letter]][4] for letter in FACE_ORDER}
    references = {letter: feature_of(sample) for letter, sample in centers.items()}
    if any(value is None or value.shape != (5,) for value in references.values()):
        raise HTTPException(status_code=422, detail="Colour samples are missing RGB or Lab measurements")
    for i, first in enumerate(FACE_ORDER):
        for second in FACE_ORDER[i + 1:]:
            if float(np.linalg.norm(references[first] - references[second])) < 7.0:
                raise HTTPException(status_code=422, detail={
                    "message": "Cube centres are too similar to calibrate. Improve lighting and recapture, or correct the centre stickers.",
                    "faces": [FACE_NAMES[first], FACE_NAMES[second]],
                })

    logical_to_color = {letter: centers[letter].get("color", "unknown") for letter in FACE_ORDER}
    logical_to_rgb = {letter: centers[letter].get("rgb") for letter in FACE_ORDER}
    facelets = []
    classified = {}
    uncertain = []
    for letter in FACE_ORDER:
        face_name = FACE_NAMES[letter]
        classified[face_name] = []
        for sample in by_face[face_name]:
            index = int(sample.get("index", len(classified[face_name])))
            measured = feature_of(sample)
            if measured is None:
                raise HTTPException(status_code=422, detail=f"{face_name} sticker {index + 1} is missing colour measurements")
            distances = sorted((float(np.linalg.norm(measured - references[c])), c) for c in FACE_ORDER)
            best_distance, predicted = distances[0]
            second_distance = distances[1][0]
            # A manual palette correction is authoritative when it matches one unique centre label.
            if sample.get("corrected"):
                matching = [c for c in FACE_ORDER if logical_to_color[c] == sample.get("color")]
                if len(matching) == 1:
                    predicted = matching[0]
                    best_distance = next(d for d, c in distances if c == predicted)
            confidence = max(0.0, min(1.0, (second_distance - best_distance) / max(second_distance, 1.0)))
            facelets.append(predicted)
            color_name = logical_to_color[predicted]
            classified[face_name].append({"index": index, "color": color_name,
                                          "logical_face": predicted, "confidence": round(confidence, 3)})
            if confidence < .12 and index != 4:
                uncertain.append({"face": face_name, "index": index, "confidence": round(confidence, 3)})
    return {"facelets": "".join(facelets), "logical_to_color": logical_to_color,
            "logical_to_rgb": logical_to_rgb, "classified": classified, "uncertain": uncertain}


def validate_facelets(facelets: str):
    if len(facelets) != 54:
        return ["Cube state must contain exactly 54 facelets"]
    if any(c not in FACE_ORDER for c in facelets):
        return ["Facelets may contain only U, R, F, D, L and B"]
    counts = {c: facelets.count(c) for c in FACE_ORDER}
    if any(v != 9 for v in counts.values()):
        return [f"Each face identifier must occur nine times (received {counts})"]
    if any(facelets[i * 9 + 4] != face for i, face in enumerate(FACE_ORDER)):
        return ["Centre stickers must match the declared URFDLB face order"]
    if kociemba is None:
        return ["Solver dependency is unavailable; install backend requirements"]
    try:
        kociemba.solve(facelets)
    except Exception as exc:
        return [f"Cube is not physically solvable: {str(exc)}"]
    return []


@app.post("/validate-cube")
def validate_cube(request: SolveRequest):
    errors = validate_facelets(request.facelets)
    return {"valid": not errors, "errors": errors, "facelets": request.facelets}


@app.post("/solve")
def solve_cube(request: SolveRequest):
    errors = validate_facelets(request.facelets)
    if errors:
        raise HTTPException(status_code=422, detail={"message": "Cube state is invalid", "errors": errors})
    try:
        solution = kociemba.solve(request.facelets)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Solver rejected cube state: {exc}") from exc
    moves = solution.split() if solution else []
    return {"solved": not moves, "moves": moves, "move_count": len(moves), "facelets": request.facelets}
