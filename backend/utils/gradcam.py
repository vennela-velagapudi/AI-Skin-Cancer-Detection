"""
utils/gradcam.py
Grad-CAM heatmap generation for EfficientNet-B0.

Supports two backends:
  1. pytorch-grad-cam (preferred)  pip install grad-cam
  2. Manual hook-based fallback
"""

import os
import uuid
import logging
import numpy as np
from io import BytesIO
import base64
from PIL import Image

import torch
import torch.nn as nn

logger = logging.getLogger(__name__)

# Where heatmap files are saved
OUTPUTS_DIR = os.path.join(os.path.dirname(__file__), "..", "outputs")
os.makedirs(OUTPUTS_DIR, exist_ok=True)

# ── Attempt to import pytorch-grad-cam ─────────────────────────────────────
try:
    from pytorch_grad_cam import GradCAM
    from pytorch_grad_cam.utils.model_targets import ClassifierOutputTarget
    from pytorch_grad_cam.utils.image import show_cam_on_image
    _HAS_LIB = True
except ImportError:
    _HAS_LIB = False
    logger.warning("pytorch-grad-cam not installed; using manual Grad-CAM fallback.")


# ── Manual Grad-CAM (fallback) ──────────────────────────────────────────────

class _ManualGradCAM:
    """Hook-based Grad-CAM for any CNN model."""

    def __init__(self, model: nn.Module, target_layer: nn.Module):
        self.model = model
        self._gradients: torch.Tensor | None = None
        self._activations: torch.Tensor | None = None

        target_layer.register_forward_hook(self._save_activation)
        target_layer.register_backward_hook(self._save_gradient)

    def _save_activation(self, module, input, output):
        self._activations = output.detach()

    def _save_gradient(self, module, grad_in, grad_out):
        self._gradients = grad_out[0].detach()

    def __call__(self, input_tensor: torch.Tensor, target_class: int) -> np.ndarray:
        self.model.zero_grad()
        output = self.model(input_tensor)

        # Build one-hot score
        if output.shape[-1] > 1:
            score = output[0, target_class]
        else:
            score = output[0, 0]

        score.backward()

        # Pool gradients across spatial dimensions
        pooled_grads = self._gradients.mean(dim=[0, 2, 3])  # (C,)
        activations = self._activations[0]                   # (C, H, W)

        # Weight activations
        for i, w in enumerate(pooled_grads):
            activations[i] *= w

        heatmap = activations.mean(dim=0).cpu().numpy()
        heatmap = np.maximum(heatmap, 0)
        if heatmap.max() > 0:
            heatmap /= heatmap.max()
        return heatmap


# ── Public GradCAMProcessor ─────────────────────────────────────────────────

class GradCAMProcessor:
    """
    Wraps either pytorch-grad-cam or the manual fallback.

    Usage
    -----
    processor = GradCAMProcessor(model)
    result    = processor.generate(input_tensor, original_pil_image, n_outputs)
    # result: { "base64": "...", "url": "/outputs/xyz.png", "filename": "xyz.png" }
    """

    def __init__(self, model: nn.Module):
        self.model = model
        self._cam = None
        self._manual_cam = None

        # Last convolutional block of EfficientNet-B0
        target_layer = model.conv_head if hasattr(model, "conv_head") else list(model.children())[-1]

        if _HAS_LIB:
            self._cam = GradCAM(model=model, target_layers=[target_layer])
            logger.info("GradCAMProcessor: using pytorch-grad-cam library.")
        else:
            self._manual_cam = _ManualGradCAM(model, target_layer)
            logger.info("GradCAMProcessor: using manual fallback.")

    # ------------------------------------------------------------------

    def generate(
        self,
        input_tensor: torch.Tensor,
        original_image: Image.Image,
        n_outputs: int,
    ) -> dict:
        """
        Generate Grad-CAM overlay.

        Returns
        -------
        dict:
          base64   – data:image/png;base64,... string
          url      – "/outputs/<filename>" (static served path)
          filename – plain filename
        """
        # Resize original to 224×224 for overlay
        img_np = np.array(
            original_image.convert("RGB").resize((224, 224)),
            dtype=np.float32,
        ) / 255.0

        try:
            if self._cam is not None:
                # pytorch-grad-cam path
                target_cat = 1 if n_outputs == 2 else 0
                grayscale_cam = self._cam(
                    input_tensor=input_tensor,
                    targets=[ClassifierOutputTarget(target_cat)],
                )[0]
                overlay = show_cam_on_image(img_np, grayscale_cam, use_rgb=True)
            else:
                # Manual fallback
                target_cat = 1 if n_outputs == 2 else 0
                grayscale_cam = self._manual_cam(input_tensor, target_cat)
                overlay = _colorize_cam(img_np, grayscale_cam)

        except Exception as exc:
            logger.error("Grad-CAM generation failed: %s", exc)
            # Return a plain copy of the image as fallback
            overlay = (img_np * 255).astype(np.uint8)

        pil_overlay = Image.fromarray(overlay)

        # ── Save to disk ───────────────────────────────────────────────
        filename = f"{uuid.uuid4().hex}.png"
        save_path = os.path.join(OUTPUTS_DIR, filename)
        pil_overlay.save(save_path, format="PNG")

        # ── Encode to base64 ───────────────────────────────────────────
        buf = BytesIO()
        pil_overlay.save(buf, format="PNG")
        b64 = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

        return {
            "base64": b64,
            "url": f"/outputs/{filename}",
            "filename": filename,
        }


# ── Helpers ─────────────────────────────────────────────────────────────────

def _colorize_cam(img_np: np.ndarray, cam: np.ndarray) -> np.ndarray:
    """Apply jet colormap to CAM and blend with original image."""
    import cv2
    cam_uint8 = np.uint8(255 * cam)
    cam_resized = cv2.resize(cam_uint8, (img_np.shape[1], img_np.shape[0]))
    heatmap = cv2.applyColorMap(cam_resized, cv2.COLORMAP_JET)
    heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    overlay = 0.4 * heatmap + 0.6 * img_np
    overlay = np.clip(overlay * 255, 0, 255).astype(np.uint8)
    return overlay
