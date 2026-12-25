import cv2
import numpy as np
import pytest

from cv.color_detection import decode_image, sample_grid, classify_rgb
from main import ClassifyRequest, FaceSamples, classify_cube, validate_facelets


def test_decode_rejects_empty_corrupt_and_oversized():
    for data in (b"", b"not an image", b"x" * (12 * 1024 * 1024 + 1)):
        with pytest.raises(ValueError):
            decode_image(data)


def test_sampling_is_row_major_and_uses_cell_centres():
    image = np.zeros((300, 300, 3), dtype=np.uint8)
    expected = []
    for row in range(3):
        line = []
        for col in range(3):
            rgb = (20 + 60 * col, 30 + 65 * row, 170)
            image[row * 100:(row + 1) * 100, col * 100:(col + 1) * 100] = rgb[::-1]
            line.append(rgb)
        expected.extend(line)
    samples = sample_grid(image)
    assert [s["index"] for s in samples] == list(range(9))
    assert [tuple(s["rgb"]) for s in samples] == expected


def test_classification_distinguishes_reference_swatches():
    expected = {"white": (245, 245, 245), "yellow": (235, 205, 25), "red": (205, 35, 35),
                "orange": (235, 115, 20), "green": (25, 145, 65), "blue": (30, 85, 195)}
    assert {classify_rgb(rgb)[0] for rgb in expected.values()} == set(expected)


def test_validation_accepts_solved_and_rejects_bad_state():
    solved = "U" * 9 + "R" * 9 + "F" * 9 + "D" * 9 + "L" * 9 + "B" * 9
    if __import__("main").kociemba is not None:
        assert validate_facelets(solved) == []
    assert validate_facelets("U" * 54)


def test_cube_classification_uses_each_face_centre_as_reference():
    names = ["Up", "Right", "Front", "Down", "Left", "Back"]
    letters = "URFDLB"
    swatches = {"U": (245, 245, 245), "R": (205, 35, 35), "F": (25, 145, 65),
                "D": (235, 205, 25), "L": (235, 115, 20), "B": (30, 85, 195)}
    faces = []
    for name, letter in zip(names, letters):
        samples = []
        rgb = list(swatches[letter])
        lab = cv2.cvtColor(np.uint8([[rgb]]), cv2.COLOR_RGB2LAB)[0, 0].tolist()
        for index in range(9):
            samples.append({"index": index, "rgb": rgb, "lab": lab, "color": letter.lower()})
        faces.append(FaceSamples(face=name, samples=samples))
    result = classify_cube(ClassifyRequest(faces=faces))
    assert result["facelets"] == "".join(face * 9 for face in letters)
