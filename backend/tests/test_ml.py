import io
import json

import torch
import yaml
from PIL import Image

from app.ml.pipeline import classify, segment
from app.ml.preprocess import normalize_image, sanitize_image
from app.ml.registry import ModelRegistry


class DummyClassifier(torch.nn.Module):
    def forward(self, value):
        batch = value.shape[0]
        return torch.ones((batch, 3))


def test_dummy_torchscript_registry_and_preprocess(tmp_path):
    model = torch.jit.trace(DummyClassifier(), torch.zeros((1, 3, 224, 224)))
    model.save(str(tmp_path / "classifier_resnet50.pt"))
    (tmp_path / "model_config.json").write_text(json.dumps({"classes": ["healthy", "rust", "blight"]}))
    (tmp_path / "model_cards.yaml").write_text(
        yaml.safe_dump(
            {
                "classifier_resnet50": {
                    "version": "test",
                    "input": {
                        "size": [224, 224],
                        "mean": [0.485, 0.456, 0.406],
                        "std": [0.229, 0.224, 0.225],
                    },
                    "output": {"softmax_inside_model": False},
                    "unsure_threshold": {"value": 0.1},
                }
            }
        )
    )

    image = Image.new("RGB", (400, 300), "green")
    buffer = io.BytesIO()
    image.save(buffer, "JPEG")
    sanitized, size = sanitize_image(buffer.getvalue())
    assert max(size) <= 2048

    registry = ModelRegistry(str(tmp_path))
    registry.load()
    card = registry.get_card("resnet50")
    assert card is not None
    tensor = normalize_image(sanitized, card.input_size, card.mean, card.std)
    with registry.semaphore:
        top3, unsure = classify(registry.classifiers["resnet50"], card, tensor)
    assert len(top3) == 3
    assert not unsure


class DummySegmenter(torch.nn.Module):
    def forward(self, value):
        batch, _, height, width = value.shape
        return torch.ones((batch, 2, height, width))


def test_versioned_classifiers_and_segmenters_layout(tmp_path):
    cls_dir = tmp_path / "classifiers" / "resnet50" / "v2"
    cls_dir.mkdir(parents=True)
    torch.jit.trace(DummyClassifier(), torch.zeros((1, 3, 224, 224))).save(str(cls_dir / "model.ts"))
    (cls_dir / "model_config.json").write_text(json.dumps({"classes": ["healthy", "rust", "blight"]}))

    # Older version should be ignored when card pins v2
    old_cls_dir = tmp_path / "classifiers" / "resnet50" / "v1"
    old_cls_dir.mkdir(parents=True)
    torch.jit.trace(DummyClassifier(), torch.zeros((1, 3, 224, 224))).save(str(old_cls_dir / "model.ts"))

    seg_dir = tmp_path / "segmenters" / "resnet50" / "2026-11-20"
    seg_dir.mkdir(parents=True)
    torch.jit.trace(DummySegmenter(), torch.zeros((1, 3, 512, 512))).save(str(seg_dir / "model.ts"))
    (seg_dir / "model_config.json").write_text(json.dumps({"input_size": [512, 512]}))

    (tmp_path / "model_cards.yaml").write_text(
        yaml.safe_dump(
            {
                "classifier_resnet50": {
                    "version": "v2",
                    "input": {
                        "size": [224, 224],
                        "mean": [0.485, 0.456, 0.406],
                        "std": [0.229, 0.224, 0.225],
                    },
                    "output": {"softmax_inside_model": False},
                },
                "segmenter_resnet50": {
                    "version": "2026-11-20",
                    "input": {
                        "size": [256, 256],
                        "mean": [0.485, 0.456, 0.406],
                        "std": [0.229, 0.224, 0.225],
                    },
                    "output": {"softmax_inside_model": False},
                },
            }
        )
    )

    registry = ModelRegistry(str(tmp_path))
    registry.load()
    cls_card = registry.get_card("resnet50")
    seg_card = registry.get_card("resnet50", segmenter=True)
    assert cls_card is not None and cls_card.version == "v2"
    assert seg_card is not None and seg_card.version == "2026-11-20"
    assert seg_card.input_size == (512, 512)


def test_convnext_classifier_alias_without_segmenter(tmp_path):
    model_path = tmp_path / "classifier_convnext.pt"
    torch.jit.trace(DummyClassifier(), torch.zeros((1, 3, 224, 224))).save(str(model_path))
    (tmp_path / "model_cards.yaml").write_text(
        yaml.safe_dump(
            {
                "classifier_convnext": {
                    "version": "test",
                    "input": {
                        "size": [224, 224],
                        "mean": [0.485, 0.456, 0.406],
                        "std": [0.229, 0.224, 0.225],
                    },
                    "output": {"softmax_inside_model": False},
                }
            }
        )
    )

    registry = ModelRegistry(str(tmp_path))
    registry.load()

    assert "convnext" in registry.classifiers
    assert registry.get_card("convnext") is not None
    assert registry.get_card("convnext", segmenter=True) is None


def test_segment_outputs_transparent_rgba_mask():
    class HalfMaskSegmenter(torch.nn.Module):
        def forward(self, value):
            batch, _, height, width = value.shape
            logits = torch.zeros((batch, 2, height, width))
            # Left half background (channel 0 > channel 1), right half lesion (channel 1 > channel 0)
            logits[:, 0, :, : width // 2] = 5.0
            logits[:, 1, :, width // 2 :] = 5.0
            return logits

    from app.ml.registry import ModelCard

    card = ModelCard(
        name="segmenter_test",
        version="test",
        input_size=(64, 64),
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225],
        classes=[],
        softmax_inside_model=False,
        unsure_threshold=None,
        mask_threshold=0.5,
        file_hash="abc",
    )
    tensor = torch.zeros((1, 3, 64, 64))
    lesion_frac, mask_img = segment(HalfMaskSegmenter(), card, tensor)
    assert abs(lesion_frac - 0.5) < 1e-5
    assert mask_img.mode == "RGBA"
    assert mask_img.size == (64, 64)
    # Background pixel (left) must be fully transparent
    assert mask_img.getpixel((0, 0))[3] == 0
    # Lesion pixel (right) must be opaque red
    assert mask_img.getpixel((63, 63)) == (239, 68, 68, 255)
