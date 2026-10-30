import io
import os
import sys
import types
import unittest
from unittest.mock import patch

# Keep unit tests independent of model weights and the optional Ultralytics
# runtime; the actual model path is configured and tested at deployment.
sys.modules.setdefault("ultralytics", types.SimpleNamespace(YOLO=object))
os.environ["VISION_API_TOKEN"] = "unit-test-token"

import cv2
import numpy as np
from fastapi import HTTPException
from starlette.datastructures import Headers, UploadFile

import app


class FakeScalar:
    def __init__(self, value):
        self.value = value

    def item(self):
        return self.value


class FakeBox:
    cls = FakeScalar(2)
    conf = FakeScalar(0.9)
    xyxy = np.array([[10.0, 20.0, 50.0, 80.0]])


class FakeModel:
    def predict(self, frame, **kwargs):
        return [types.SimpleNamespace(boxes=[FakeBox()])]


class VisionServiceTests(unittest.IsolatedAsyncioTestCase):
    def image_upload(self, mime="image/png", data=None):
        if data is None:
            ok, encoded = cv2.imencode(".png", np.zeros((100, 200, 3), dtype=np.uint8))
            self.assertTrue(ok)
            data = encoded.tobytes()
        return UploadFile(
            io.BytesIO(data),
            filename="frame.png",
            headers=Headers({"content-type": mime}),
        )

    def test_density_labels_are_explicit_heuristics(self):
        self.assertEqual(app.density_label(3, 1), "low")
        self.assertEqual(app.density_label(12, 2), "moderate")
        self.assertEqual(app.density_label(27, 3), "high")

    def test_token_is_required_and_compared(self):
        with self.assertRaises(HTTPException) as missing:
            app.require_token(None)
        self.assertEqual(missing.exception.status_code, 401)
        app.require_token("Bearer unit-test-token")

    async def test_yolo_result_returns_normalized_vehicle_box(self):
        with patch.object(app, "get_model", return_value=FakeModel()):
            result = await app.detect_frame(self.image_upload(), lanes=2)
        self.assertEqual(result.density, "low")
        self.assertEqual(result.detections[0].label, "car")
        self.assertEqual(result.detections[0].box, (0.05, 0.2, 0.2, 0.6))

    async def test_rejects_non_image_upload(self):
        with self.assertRaises(HTTPException) as response:
            await app.detect_frame(self.image_upload(mime="video/mp4"), lanes=2)
        self.assertEqual(response.exception.status_code, 415)

    async def test_rejects_corrupt_image(self):
        with self.assertRaises(HTTPException) as response:
            await app.detect_frame(self.image_upload(data=b"not an image"), lanes=2)
        self.assertEqual(response.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
