"""
utils/preprocessing.py
Image preprocessing pipeline for EfficientNet-B0 inference.
"""

from torchvision import transforms
from PIL import Image
import torch

# ImageNet normalization stats (same as training)
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD  = [0.229, 0.224, 0.225]

# Input size expected by EfficientNet-B0
INPUT_SIZE = 224

_transform = transforms.Compose([
    transforms.Resize((INPUT_SIZE, INPUT_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
])


def preprocess_image(image: Image.Image) -> torch.Tensor:
    """
    Preprocess a PIL image for inference.

    Steps:
      1. Convert to RGB (handles grayscale / RGBA)
      2. Resize to 224 × 224
      3. Convert to float tensor in [0, 1]
      4. Normalize with ImageNet mean/std

    Returns
    -------
    torch.Tensor  shape (1, 3, 224, 224)
    """
    image = image.convert("RGB")
    tensor = _transform(image)           # (3, 224, 224)
    return tensor.unsqueeze(0)           # (1, 3, 224, 224)


def pil_to_numpy_rgb(image: Image.Image, size: int = INPUT_SIZE):
    """
    Return a float32 NumPy array in [0, 1] with shape (H, W, 3).
    Used for Grad-CAM overlay rendering.
    """
    import numpy as np
    img = image.convert("RGB").resize((size, size))
    return (np.array(img, dtype=np.float32) / 255.0)
