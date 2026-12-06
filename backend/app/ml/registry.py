import hashlib
import json
import threading
from dataclasses import dataclass
from pathlib import Path

import torch
import yaml


@dataclass
class ModelCard:
    name: str
    version: str
    input_size: tuple[int, int]
    mean: list[float]
    std: list[float]
    classes: list[str]
    softmax_inside_model: bool
    unsure_threshold: float | None
    mask_threshold: float
    file_hash: str


class ModelRegistry:
    def __init__(self, models_dir: str):
        path = Path(models_dir)
        if not path.is_absolute() and not path.exists():
            backend_relative = (Path(__file__).resolve().parents[2] / path).resolve()
            project_relative = (Path(__file__).resolve().parents[3] / path).resolve()
            if backend_relative.exists():
                path = backend_relative
            elif project_relative.exists():
                path = project_relative
        self.models_dir = path.resolve()
        self.cards: dict[str, dict] = {}
        self.classifiers: dict[str, torch.jit.ScriptModule] = {}
        self.segmenters: dict[str, torch.jit.ScriptModule] = {}
        self.metadata: dict[str, ModelCard] = {}
        self.semaphore = threading.BoundedSemaphore(2)

    def load(self) -> None:
        card_file = self.models_dir / "model_cards.yaml"
        if card_file.exists():
            self.cards = yaml.safe_load(card_file.read_text()) or {}

        aliases: dict[str, tuple[str, str | None]] = {
            "resnet50": ("classifier_resnet50", "segmenter_resnet50"),
            "mobilenet": (
                "classifier_mobilenet_v3",
                "segmenter_mobilenet_v3",
            ),
            "convnext": ("classifier_convnext", None),
        }
        for public_name, (classifier_card, segmenter_card) in aliases.items():
            classifier = self.cards.get(classifier_card)
            if classifier:
                model = self._load_public_model(public_name, classifier_card, classifier)
                if model:
                    self.classifiers[public_name] = model
            segmenter = self.cards.get(segmenter_card) if segmenter_card else None
            if segmenter:
                model = self._load_public_model(public_name, segmenter_card, segmenter, segmenter=True)
                if model:
                    self.segmenters[public_name] = model

    def _resolve_model_path(
        self,
        public_name: str,
        card_name: str,
        card: dict,
        *,
        segmenter: bool = False,
    ) -> tuple[Path | None, str | None]:
        """Locate the versioned model artifact under classifiers/ or segmenters/, with flat fallback."""
        task_dir = "segmenters" if segmenter else "classifiers"
        model_root = self.models_dir / task_dir / public_name
        if model_root.is_dir():
            card_version = card.get("version")
            version_dir: Path | None = None
            if card_version is not None:
                candidate_dir = model_root / str(card_version)
                if candidate_dir.is_dir():
                    version_dir = candidate_dir
            if version_dir is None:
                version_dirs = sorted(d for d in model_root.iterdir() if d.is_dir())
                if version_dirs:
                    version_dir = version_dirs[-1]
            if version_dir is not None:
                for filename in ("model.ts", "model.pt", f"{public_name}.ts", f"{public_name}.pt"):
                    candidate = version_dir / filename
                    if candidate.is_file():
                        return candidate, version_dir.name
                for pattern in ("*.ts", "*.pt"):
                    matches = sorted(version_dir.glob(pattern))
                    if matches:
                        return matches[0], version_dir.name

        flat_candidates = [
            self.models_dir / f"{card_name}.pt",
            self.models_dir / f"{public_name}.pt",
            self.models_dir / f"{card_name}.ts",
            self.models_dir / f"{public_name}.ts",
        ]
        flat_path = next((item for item in flat_candidates if item.is_file()), None)
        return flat_path, None

    def _load_public_model(
        self,
        public_name: str,
        card_name: str,
        card: dict,
        *,
        segmenter: bool = False,
    ):
        path, resolved_version = self._resolve_model_path(
            public_name, card_name, card, segmenter=segmenter
        )
        if not path:
            return None

        model = torch.jit.load(str(path), map_location="cpu")
        model.eval()
        input_spec = card["input"]
        size = tuple(input_spec["size"])
        mean = list(input_spec["mean"])
        std = list(input_spec["std"])
        config_file = path.with_name("model_config.json")
        classes: list[str] = []
        if config_file.exists():
            config = json.loads(config_file.read_text())
            classes = config.get("classes") or config.get("class_names") or []
            if isinstance(config.get("input_size"), list) and len(config["input_size"]) == 2:
                size = tuple(config["input_size"])
            if isinstance(config.get("normalization_mean"), list):
                mean = list(config["normalization_mean"])
            if isinstance(config.get("normalization_std"), list):
                std = list(config["normalization_std"])
        output = card.get("output", {})
        unsure = card.get("unsure_threshold", {}).get("value")
        mask_threshold = card.get("lesion_threshold", {}).get("value", 0.5)
        metadata = ModelCard(
            name=card_name,
            version=resolved_version or str(card.get("version", "unknown")),
            input_size=(int(size[0]), int(size[1])) if len(size) == 2 else (224, 224),
            mean=mean,
            std=std,
            classes=classes,
            softmax_inside_model=bool(output.get("softmax_inside_model", False)),
            unsure_threshold=float(unsure) if unsure is not None else None,
            mask_threshold=float(mask_threshold),
            file_hash=hashlib.sha256(path.read_bytes()).hexdigest(),
        )
        key = f"{card_name}:classifier" if not segmenter else f"{card_name}:segmenter"
        self.metadata[key] = metadata
        dummy = torch.zeros((1, 3, metadata.input_size[0], metadata.input_size[1]))
        with torch.inference_mode():
            model(dummy)
        return model

    def get_card(self, public_name: str, segmenter: bool = False) -> ModelCard | None:
        card_names = {
            "resnet50": ("classifier_resnet50", "segmenter_resnet50"),
            "mobilenet": ("classifier_mobilenet_v3", "segmenter_mobilenet_v3"),
            "convnext": ("classifier_convnext", None),
        }
        names = card_names.get(public_name)
        if names is None:
            return None
        card_name = names[1] if segmenter else names[0]
        if card_name is None:
            return None
        key = f"{card_name}:{'segmenter' if segmenter else 'classifier'}"
        return self.metadata.get(key)

    def is_loaded(self) -> bool:
        return bool(self.classifiers)
